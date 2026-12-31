import type { LapProps } from "./LapEnd";
import { glows } from "./Wall";

/** Which picture: the whole street, or one drawing (its place in `pieces` on the street). */
export type Picture = { what: "street" | number; zh: boolean; lap: number; alone?: LapProps["alone"]; passed?: LapProps["passed"]; top: { name: string; pts: number }[]; pieces: LapProps["pieces"] };

export type Made = { file: File; url: string; h: number; /** with the street's own light, not drawn flat */ lit: boolean };

/*
 * The pictures to keep, each made once. The street's own is made while everyone is still looking at the
 * street (Street.tsx), so that it's there when somebody wants it; a sign's own when it's asked for.
 */
type Kept = { of: Picture; made: Promise<Made>; there?: Made };
const kept = new Map<Picture["what"], Kept>();

/** Would it come out the same? (The lists are put together anew each time the screen is; what's in them stays.) */
const alike = (a: Picture, b: Picture) =>
  a.zh === b.zh &&
  a.lap === b.lap &&
  JSON.stringify([a.alone, a.passed, a.top]) === JSON.stringify([b.alone, b.passed, b.top]) &&
  a.pieces.length === b.pieces.length &&
  a.pieces.every((p, i) => {
    const q = b.pieces[i];
    return p.ink === q.ink && p.word.zh === q.word.zh && p.word.en === q.word.en && p.by === q.by && p.note === q.note && !p.chain === !q.chain && p.got.join("\n") === q.got.join("\n");
  });

/** The picture as a data: address: what WeChat's long press saves and sends (it doesn't take a blob: one). */
const dataUrlOf = (blob: Blob): Promise<string> =>
  new Promise((done, fail) => {
    const reader = new FileReader();
    reader.onload = () => done(String(reader.result));
    reader.onerror = () => fail(reader.error);
    reader.readAsDataURL(blob);
  });

/** What the pictures are painted with, fetched when the street comes up: a phone may have to go to the network for it. */
export const brushes = () => import("./card");

async function make(p: Picture): Promise<Made> {
  const { paintPoster, pictureOf } = await brushes();
  const whole = p.what === "street";
  // (a page of a book of 传画: the whole book, from its word to what became of it)
  const chain = whole ? undefined : p.pieces[0]?.chain;
  const { canvas, lit } = chain ? await (await import("./pass/chain")).paintChain(chain, p.zh) : await paintPoster({ zh: p.zh, whole, lap: p.lap, alone: p.alone, passed: p.passed, top: p.top, pieces: p.pieces });
  const blob = await pictureOf(canvas);
  const url = await dataUrlOf(blob);
  const d = new Date();
  const two = (n: number) => String(n).padStart(2, "0");
  const word = whole ? "street" : (p.pieces[0]?.word.en ?? "drawing").replace(/\W+/g, "-").toLowerCase();
  return { file: new File([blob], `changle-draw-${word}-${d.getFullYear()}-${two(d.getMonth() + 1)}-${two(d.getDate())}.jpg`, { type: "image/jpeg" }), url, h: canvas.height, lit };
}

/** The picture if it's there already. */
export function thereIs(p: Picture): Made | undefined {
  const k = kept.get(p.what);
  return k && alike(k.of, p) ? k.there : undefined;
}

/** The picture: made now, unless it is or is being made. */
export function keep(p: Picture): Promise<Made> {
  const was = kept.get(p.what);
  if (was && alike(was.of, p)) return was.made;
  const k: Kept = { of: p, made: make(p) };
  kept.set(p.what, k);
  // (it didn't come out, or came out flat on a phone that has just shown the street: it's tried again the next time)
  const again = () => void (kept.get(p.what) === k && kept.delete(p.what));
  k.made.then((m) => (m.lit || !glows() ? (k.there = m) : again()), again);
  return k.made;
}

/** The street is left: its pictures go with it. */
export const forget = () => kept.clear();
