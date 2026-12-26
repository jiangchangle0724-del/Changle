/** The pictures of people's own 公仔 at a table (shared/seat.ts), as the page and the night's poster draw them. */
import { API } from "../../config";
import { SEAT, SEAT_MOODS, type SeatMood } from "../../shared/seat";
import type { Feel } from "../../shared/loud";
import { ACTS } from "./feel";
import { plain } from "./mood";

/** A 公仔's moods, see-through behind, and how far down its picture the top of its head is (a crown sits there). */
export type Moods = { sheet: HTMLCanvasElement; top: number };

/** (one at a time, a breath between two: a full table's would hold a slow phone up) */
let turn: Promise<unknown> = Promise.resolve();

/** The one picture its owner's phone drew (shared/seat.ts), made see-through: its lower half says where the toy is. */
async function open(uid: string, v: number): Promise<Moods> {
  const img = new Image();
  img.crossOrigin = "anonymous";
  img.src = `${API}/figure/${uid}/seat?v=${v}`;
  await img.decode();
  const mine = turn.then(() => new Promise((ok) => setTimeout(ok, 8))).then(() => seeThrough(img));
  turn = mine.catch(() => {});
  return mine;
}
function seeThrough(img: HTMLImageElement): Moods {
  const [w, h] = [img.naturalWidth, img.naturalHeight / 2];
  const sheet = document.createElement("canvas");
  sheet.width = w;
  sheet.height = h;
  const g = sheet.getContext("2d", { willReadFrequently: true })!;
  g.drawImage(img, 0, h, w, h, 0, 0, w, h);
  const shape = g.getImageData(0, 0, w, h).data;
  g.drawImage(img, 0, 0, w, h, 0, 0, w, h);
  const all = g.getImageData(0, 0, w, h);
  // (a JPEG leaves a little dust round an edge: near black is nothing, near white is all of it)
  for (let i = 3; i < shape.length; i += 4) all.data[i] = Math.max(0, Math.min(255, ((shape[i - 3] - 14) * 255) / 226));
  g.putImageData(all, 0, 0);
  // its head's top: the first line with something across the middle of it
  const cell = Math.round(w / SEAT.cols);
  let top = 0;
  for (; top < cell / 2; top++) {
    let n = 0;
    for (let x = cell * 0.32; x < cell * 0.68; x++) if (all.data[(top * w + Math.floor(x)) * 4 + 3] > 128) n++;
    if (n > cell * 0.14) break;
  }
  return { sheet, top: top / cell };
}

/** Everyone seen lately, held on to, so a face changes at once. */
const kept = new Map<string, { moods?: Moods | null; coming: Promise<Moods | null> }>();
export function moodsOf(uid: string, v: number) {
  const key = `${uid}.${v}`;
  let k = kept.get(key);
  if (k) kept.delete(key);
  else {
    const fresh: { moods?: Moods | null; coming: Promise<Moods | null> } = { coming: open(uid, v).catch(() => null) };
    // (one that didn't come is asked for again the next time)
    void fresh.coming.then((m) => ((fresh.moods = m), m || kept.delete(key)));
    k = fresh;
  }
  kept.set(key, k);
  if (kept.size > 18) kept.delete(kept.keys().next().value!);
  return k;
}

/** One mood of it, `size` wide with its top left corner at (x, y). */
export function drawMood(g: CanvasRenderingContext2D, m: Moods, mood: SeatMood, x: number, y: number, size: number) {
  const cell = m.sheet.width / SEAT.cols;
  let i = SEAT_MOODS.indexOf(mood);
  // (drawn before there were as many)
  if (Math.floor(i / SEAT.cols) * cell >= m.sheet.height) i = SEAT_MOODS.indexOf(mood === "blink" ? mood : plain(mood));
  // (a hair inside its own cell, or the one above shows along the top)
  g.drawImage(m.sheet, (i % SEAT.cols) * cell + 1, Math.floor(i / SEAT.cols) * cell + 1, cell - 2, cell - 2, x, y, size, size);
}
/** Where the crown goes: drawn for a 团子, whose head begins at `HEAD` of its picture, it's put on top of this one's, a little smaller. (guest.css does the same.) */
export const CROWN = { head: 0.37, sink: 0.02, size: 0.82 };

/** The same, filling a canvas of its own, in the light of a mood they have put on (feel.ts): their colours turn, their light and their folds stay. */
export function drawFelt(g: CanvasRenderingContext2D, m: Moods, mood: SeatMood, feel: Feel | undefined, size: number) {
  g.clearRect(0, 0, size, size);
  drawMood(g, m, mood, 0, 0, size);
  const [colour, much] = (feel && ACTS[feel].tint) ?? [];
  if (!colour) return;
  g.globalCompositeOperation = "color";
  g.globalAlpha = much!;
  g.fillStyle = colour;
  g.fillRect(0, 0, size, size);
  // (only where they are)
  g.globalCompositeOperation = "destination-in";
  g.globalAlpha = 1;
  drawMood(g, m, mood, 0, 0, size);
  g.globalCompositeOperation = "source-over";
}
