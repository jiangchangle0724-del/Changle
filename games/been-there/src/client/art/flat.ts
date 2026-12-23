// The drawn board's pictures (made from the 3D board's own toys and islands by scripts/toys/flat.cjs, into
// media/flat), and how they're laid out: what the script draws them by and the board shows them by. A
// picture is cut to what's in it, so its box on the page is the thing's own; where it goes, from the foot of
// what it shows, is in flat.json, with where each city's plate is on the map.
import { file } from "../base";
import made from "./flat.json" with { type: "json" };

/** The map in the board's middle: its radius (board units, of the board's 1000). */
export const MAP_R = 320;

/** A traveler, head to base, in each of its six moods: the frame it's drawn in (pixels), how much of the
 * toy's own lengths that takes in from top to bottom, how much of it is under its feet, and from how high
 * it's seen (degrees). */
export const FIGURE = { w: 276, h: 300, tall: 3.06, below: 0.28, pitch: 15 };

/** A landmark, or the bank's chest between its palms: the same (`tall` in the islands' lengths). */
export const MARK = { cell: 150, tall: 0.56, bank: 0.84, below: 0.13, pitch: 32 };

/** A picture's box from the foot of what it shows (pixels: left, top, width, height). */
type Box = [number, number, number, number];
const { places, figures, marks } = made as unknown as { places: Record<string, [number, number]>; figures: Record<string, Record<string, Box>>; marks: Record<string, Box> };

/** Where each city's plate is on the map (of its radius). */
export const PLACES = places;

const at = ([x, y, w, h]: Box, k: number) => ({ x: +(x * k).toFixed(1), y: +(y * k).toFixed(1), width: +(w * k).toFixed(1), height: +(h * k).toFixed(1) });

export const figureUrl = (key: string, mood: string) => file(`flat/${key}-${mood}.webp`);
const landmarkUrl = (id: string) => file(`flat/${id}.webp`);
/** A traveler's picture for an <image>, `unit` to one of the toy's own lengths, its feet at (0, 0). */
export const figure = (key: string, mood: string, unit: number) => ({ href: figureUrl(key, mood), ...at(figures[key][mood], (unit * FIGURE.tall) / FIGURE.h) });

/** A landmark's ("bank": the chest's), `unit` to one of the islands' lengths, its foot at (0, 0). */
export const landmark = (id: string, unit: number) => ({ href: landmarkUrl(id), ...at(marks[id], (unit * (id === "bank" ? MARK.bank : MARK.tall)) / MARK.cell) });

// The pictures already in, kept, so one that comes up later (a mood, a city just bought) is there at once.
const kept = new Map<string, HTMLImageElement>();
const ready = new Set<string>();
/** Whether a picture is in, ready to be drawn. */
export const isIn = (url: string) => ready.has(url);
/** Bring a picture in. (One that can't come now is asked for again the next time.) */
export async function bring(url: string): Promise<void> {
  if (ready.has(url)) return;
  const img = kept.get(url) ?? new Image();
  if (!kept.has(url)) {
    kept.set(url, img);
    img.src = url;
  }
  try {
    await img.decode();
    ready.add(url);
  } catch {
    kept.delete(url);
  }
}
/** Every picture a game with these travelers may come to show, one after another. */
export async function bringAll(keys: string[]): Promise<void> {
  for (const url of [...keys.flatMap((k) => Object.keys(figures[k]).map((mood) => figureUrl(k, mood))), ...Object.keys(marks).map(landmarkUrl)]) await bring(url);
}
