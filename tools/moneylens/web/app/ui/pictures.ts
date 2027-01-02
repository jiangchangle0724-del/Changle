// Pictures of a payment app's bill, chosen on this device and read on it (Steve, 24 December 2026), or of a bank's
// statement (31 December 2026): each is opened, what is written on it is read by the worker (src/web/ocrload.ts), and
// from all of them together come the payments (src/core/shots.ts), or the statements (src/core/scans.ts, in the readers'
// worker), as from any file. No picture is sent anywhere or kept: the page holds the chosen files while the statement is
// looked at, to show the part of a picture a line was read from.
import type { Hints, Reading } from "../../../src/app/importing";
import type { Day } from "../../../src/core/dates";
import type { ParsedLine } from "../../../src/core/model";
import type { PdfPage } from "../../../src/core/pdftext";
import type { Receipt } from "../../../src/core/receipt";
import type { Scan } from "../../../src/core/scans";
import { dayTaken, keyOf, readShots, statementOf, type Bill, type Piece, type Shot, type Where } from "../../../src/core/shots";
import { slicesOf, type Fall } from "../../../src/ocr/reader";
import { pictureOf } from "../../../src/web/canvasfile";
import { NoReading, startOcr, type Ocr } from "../../../src/web/ocrload";
import { drawPart } from "../../../src/web/part";
import { readIn } from "../../../src/web/readerload";
import { todayHere } from "./common";
import type { Whole } from "./reading";

export const isPicture = (file: File): boolean => file.type.startsWith("image/") || /\.(?:png|jpe?g|webp|hei[cf])$/i.test(file.name);

/** What the preview says of a statement read from pictures, beside its lines: where on them each is (by `keyOf`), and of an app's bill what it says of itself. */
export type ShotNotes = {
  files: readonly File[];
  where: Map<string, Where>;
  bill?: Pick<Bill, "app" | "back" | "returned">;
};
/** By a statement's own list of lines, which stays the same list from the reading to the preview. */
export const notesOf = new WeakMap<readonly ParsedLine[], ShotNotes>();

/** What pages were made of, where that was pictures: by the pages themselves, as long as they are. */
const madeOf = new WeakMap<readonly PdfPage[], { scan: Omit<Scan, "pages">; files?: readonly File[] }>();
/** The page a pasted list was made into: read again as that, and held against no picture. */
export function pagesOf(page: PdfPage, scan: Omit<Scan, "pages">): readonly PdfPage[] {
  const pages = [page];
  madeOf.set(pages, { scan });
  return pages;
}
function noted(reading: Reading, files: readonly File[]): Reading {
  if (reading.is === "read") for (const [n, { lines }] of reading.statements.entries()) {
    notesOf.set(lines, { files, where: new Map(lines.flatMap((line, i): [string, Where][] => { const at = reading.where?.[n]?.[i]; return at ? [[keyOf(line, i), at]] : []; })) });
  }
  return reading;
}
/** Reads a PDF's pages; or those pictures were made into, and then of each line it is known where on them it is. */
export async function pagesRead(pages: readonly PdfPage[], hints: Hints): Promise<Reading> {
  const made = madeOf.get(pages), reading = await readIn({ op: "pages", pages, hints, ...(made ? { scan: made.scan } : {}) });
  return made?.files ? noted(reading, made.files) : reading;
}

/** How far the reading is: which picture, how much of what reads them has come (the first time), what is on it so far. */
export type Went = { n: number; of: number; part: number; fetching: number | null; picture: ImageBitmap | null; pieces: readonly Piece[]; /** how far the page on it leans */ fall?: Fall | undefined; found: number };

/** Wider than any phone's own screen: a larger picture is made smaller first. One wider than it is high can be a computer's screen, with small text all over it. */
const WIDEST = 1440, WIDE_SCREEN = 2560;
/** How many dots across a picture of this shape is read at, at most. */
export const widestOf = (width: number, height: number): number => (width > height ? WIDE_SCREEN : WIDEST);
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
  drawPart(draw, picture, [0, from / scale, picture.width, height / scale], [0, 0, width, height]);
  const { data } = draw.getImageData(0, 0, width, height);
  // (an iPhone counts a canvas against the page until it is let go of)
  canvas.width = canvas.height = 0;
  return { data, width, height } as ImageData;
}

/** A picture turned so far clockwise, as a picture of its own: a sheet photographed from above often lies on its side, since the phone cannot tell which way up it is. */
async function turned(picture: ImageBitmap, by: 90 | 180, file: File): Promise<File> {
  const canvas = document.createElement("canvas"), { width, height } = picture, scale = Math.min(1, WIDE_SCREEN / Math.max(width, height)), [w, h] = [Math.round(width * scale), Math.round(height * scale)];
  [canvas.width, canvas.height] = by === 90 ? [h, w] : [w, h];
  const draw = canvas.getContext("2d")!;
  draw.fillStyle = "white";
  draw.fillRect(0, 0, canvas.width, canvas.height);
  if (by === 90) draw.setTransform(0, 1, -1, 0, h, 0);
  else draw.setTransform(-1, 0, 0, -1, w, h);
  draw.drawImage(picture, 0, 0, w, h);
  return pictureOf(canvas, file.name, file.lastModified);
}

/**
 * Reads the chosen pictures, one after the other, and answers as the reading of files does: the bill of each app there is
 * one of; each statement of a bank's there is; or why there is neither. `here`: whether the screen still waits; once it
 * does not, the answer is null. `stop`: puts the worker away at once, in the middle of a picture.
 */
export function readPictures(files: readonly File[], hints: Hints, here: () => boolean, went: (now: Went) => void): { done: Promise<Whole[] | null>; stop: () => void } {
  let ocr: Ocr | undefined;
  return { done: readAll(files, hints, here, went, (started) => (ocr = started)), stop: () => ocr?.end() };
}

const refused = (why: "no-picture" | "no-picture-reader" | "no-payments" | "not-a-bill" | "a-receipt"): Whole[] => [{ reading: { is: "refused", why } }];

/**
 * A shop's receipt, off one picture (Receipt.tsx): what a line entered by hand asks for, and the picture as it was read, to
 * show where on it that stands. `why`: the picture could not be opened, or nothing could read it; "no-receipt": it is none.
 */
export type ReceiptRead = { receipt: Receipt; file: File } | { why: "no-picture" | "no-picture-reader" | "no-receipt" };
export function readReceipt(file: File, usual: string, here: () => boolean, went: (now: Went) => void): { done: Promise<ReceiptRead | null>; stop: () => void } {
  let ocr: Ocr | undefined;
  const read = async (picture: File, again: boolean): Promise<ReceiptRead | null> => {
    const seen = await shotsOn([picture], here, went, (started) => (ocr = started), () => 0);
    if (!seen || typeof seen === "string") return seen ? { why: seen } : null;
    const shot = seen.shots[0]!, answer = await readIn({ op: "receipt", shot, usual });
    if (!here()) return null;
    if (answer.is !== "receipt") return { why: "no-picture-reader" };
    if (answer.receipt) return { receipt: { day: shot.day, ...answer.receipt }, file: seen.files[0]! };
    if (again || shot.height >= 1) return { why: "no-receipt" };
    // (a slip is higher than it is wide: this one lay on its side, with too little on it for the reader to tell)
    const lying = await createImageBitmap(seen.files[0]!), up = await turned(lying, 90, file);
    lying.close();
    return here() ? read(up, true) : null;
  };
  return { done: read(file, false), stop: () => ocr?.end() };
}

/** What is written on the chosen pictures, and the pictures as they were read; or why one could not be; null once the screen no longer waits. `count`: how many things it has found so far, to say. */
async function shotsOn(chosen: readonly File[], here: () => boolean, went: (now: Went) => void, started: (ocr: Ocr) => void, count: (shots: readonly Shot[]) => number): Promise<{ shots: Shot[]; files: File[] } | "no-picture" | "no-picture-reader" | null> {
  // (each as it is read: one that had to be turned first takes the chosen one's place)
  const today = todayHere(), shots: Shot[] = [], files = [...chosen];
  let ocr: Ocr | undefined, fetching: number | null = 0, now: Went = { n: 1, of: files.length, part: 0, fetching, picture: null, pieces: [], found: 0 };
  const say = (next: Partial<Went>): void => { if (here()) went((now = { ...now, ...next })); };
  try {
    for (const [i, file] of chosen.entries()) {
      const day = dayTaken({ name: file.name, lastModified: file.lastModified, bytes: new Uint8Array(await file.slice(0, 65_536).arrayBuffer()) }, today, dayAt);
      let picture: ImageBitmap, pieces: Piece[] = [], fall: Fall | undefined;
      // (read again where it lies on its side or stands on its head: on its feet after two turns)
      for (let turns = 0; ; turns++) {
        try {
          picture = await createImageBitmap(files[i]!);
        } catch {
          return here() ? "no-picture" : null;
        }
        if (!here()) return null;
        const width = Math.min(widestOf(picture.width, picture.height), picture.width), scale = width / picture.width, slices = slicesOf(width, Math.round(picture.height * scale));
        // (nothing is fetched for a picture that cannot be opened)
        if (!ocr) started((ocr = startOcr((part) => { if (fetching !== null) say({ fetching: (fetching = part) }); })));
        now.picture?.close();
        pieces = [], fall = undefined;
        let turn: 90 | 180 | undefined;
        say({ n: i + 1, part: 0, picture, pieces, fall });
        for (const [s, { from, to, keep }] of slices.entries()) {
          const down = (p: Piece): Piece => ({ ...p, y: p.y + from / width, y1: p.y1 + from / width }), before = [...pieces], sofar: Piece[] = [];
          pieces.push(...(await ocr.read(dots(picture, width, from, to, scale), [keep[0] - from, keep[1] - from], (part, piece) => {
            fetching = null;
            if (piece) sofar.push(down(piece));
            say({ fetching, part: (s + part) / slices.length, pieces: [...before, ...sofar] });
          }, (how) => {
            fetching = null;
            if (how.turn) turn = how.turn;
            else if (slices.length === 1 && (how.by || how.more)) say({ fall: (fall = how) });
          })).map(down));
          if (!here()) return null;
        }
        if (!turn || turns > 1) break;
        files[i] = await turned(picture, turn, file);
      }
      // (a picture read in parts is a phone's own screen, and leans nowhere)
      shots.push({ pieces, height: picture.height / picture.width, day, ...(fall ? { fall } : {}) });
      say({ part: 1, pieces, found: count(shots) });
    }
  } catch (error) {
    return here() ? (error instanceof NoReading ? "no-picture-reader" : "no-picture") : null;
  } finally {
    ocr?.end();
    now.picture?.close();
  }
  return { shots, files };
}

async function readAll(chosen: readonly File[], hints: Hints, here: () => boolean, went: (now: Went) => void, started: (ocr: Ocr) => void): Promise<Whole[] | null> {
  const seen = await shotsOn(chosen, here, went, started, (more) => { const read = readShots(more); return read.ok ? read.bills.reduce((n, bill) => n + bill.paid.length, 0) : 0; });
  if (!seen || typeof seen === "string") return seen && refused(seen);
  const { shots, files } = seen;
  // Whose each is: an app's list or payment has its own words and its own way with a day and a time; the others are a bank's.
  const one = shots.map((shot) => readShots([shot])), banks = shots.flatMap((_, i) => { const read = one[i]!; return !read.ok && read.why === "not-a-bill" ? [i] : []; });
  const found: Whole[] = [];
  let others = banks;
  if (banks.length) {
    const read = await readIn({ op: "pictures", shots: banks.map((i) => shots[i]!), hints });
    if (!here()) return null;
    for (const { reading, scan } of read.is === "pictures" ? read.found : []) {
      if (reading.is !== "read") continue;
      const { pages, ...rest } = scan, mine = banks.map((i) => files[i]!);
      madeOf.set(pages, { scan: rest, files: mine });
      found.push({ reading: noted(reading, mine), pages });
      others = others.filter((i) => !scan.parts.some((parts) => parts.some((part) => banks[part.shot] === i)));
    }
  }
  // (one that is neither, among an app's own: a part of its list with none of its words on it)
  const bills = shots.flatMap((shot, i) => (!banks.includes(i) || others.includes(i) ? [{ shot, file: files[i]! }] : [])), read = readShots(bills.map(({ shot }) => shot));
  if (read.ok) {
    found.unshift({ reading: { is: "read", from: "shots", statements: read.bills.map((bill) => {
      const { statement, where } = statementOf(bill);
      notesOf.set(statement.lines, { files: bills.map(({ file }) => file), where, bill: { app: bill.app, back: bill.back, returned: bill.returned } });
      return statement;
    }) } });
  } else if (!found.length || others.length) {
    // (a shop's receipt is not one of these, and has a place of its own)
    const slip = read.why === "not-a-bill" && shots.length === 1 ? await readIn({ op: "receipt", shot: shots[0]!, usual: "CAD" }) : null;
    if (!here()) return null;
    found.push(...refused(read.why === "no-lines" ? "no-payments" : slip?.is === "receipt" && slip.receipt?.total !== undefined ? "a-receipt" : "not-a-bill"));
  }
  return found;
}
