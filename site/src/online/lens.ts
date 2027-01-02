/*
 * How near the camera that reads QR codes looks, and how its picture is read (Viewfinder.tsx).
 * Steve, 2027-01-01, from the sofa: two fingers on the picture made the whole page bigger, and the code on
 * the TV stayed too small to read. Now they bring the camera nearer: with its own zoom where the phone lends
 * it (iPhones since iOS 17, most Androids: more to see), and by showing and reading only the middle where it doesn't.
 */
import type { DecodeOpts, Image } from "qr/decode.js";

/** What a camera's own zoom can do: its number where it stands (1 on a phone; some count from 100), and its largest. */
export type Own = { at: number; max: number };

/** The steps on the picture. Two fingers stop anywhere between. */
export const STEPS = [1, 2, 4] as const;
/** Nearer than this, a hand's shake is all there is to see; and without a zoom of its own, there's nothing more to see sooner. */
const NEAREST = 8;
const NEAREST_DRAWN = 4;

/** The camera's own zoom, if it has one and lends it. */
export function ownZoom(track: MediaStreamTrack): Own | null {
  const can = (track.getCapabilities?.() as { zoom?: { min: number; max: number } } | undefined)?.zoom;
  if (!can || !(can.max > can.min)) return null;
  const at = (track.getSettings() as { zoom?: number }).zoom || Math.max(1, can.min);
  return can.max > at ? { at, max: can.max } : null;
}

export const nearest = (own: Own | null) => (own ? Math.min(NEAREST, Math.max(NEAREST_DRAWN, own.max / own.at)) : NEAREST_DRAWN);

/** To look `zoom` times as near: the number for the camera's own zoom (as far as it goes), and how many times the rest is cut out of its picture. */
export function share(zoom: number, own: Own | null): { lens: number | null; cut: number } {
  if (!own) return { lens: null, cut: zoom };
  const lens = Math.min(own.max, own.at * zoom);
  return { lens, cut: (zoom * own.at) / lens };
}

/** The step that is lit, and what it says: "2×", "2.6×". */
export const litStep = (zoom: number) => STEPS.reduce<number>((lit, s) => (zoom >= s - 0.05 ? s : lit), 1);
export const times = (zoom: number) => `${Math.round(zoom * 10) / 10}×`;

/**
 * Two fingers, one of them at least on `picture`: the camera's (`to`, from where it was: `from`, or null while there is none),
 * wherever the other one is, and not the page's. (scan.css tells the browser so too; iPhones have pinches of their own besides, to be called off.)
 */
export function pinches(picture: () => Element | null, from: () => number | null, to: (zoom: number) => void): () => void {
  let held: { apart: number; zoom: number } | null = null;
  const apart = ({ touches: [a, b] }: TouchEvent) => Math.hypot(a.clientX - b.clientX, a.clientY - b.clientY) || 1;
  const down = (e: TouchEvent) => {
    const zoom = from();
    held = zoom !== null && e.touches.length === 2 && Array.from(e.touches).some((t) => picture()?.contains(t.target as Node)) ? { apart: apart(e), zoom } : null;
    if (held && e.cancelable) e.preventDefault();
  };
  const move = (e: TouchEvent) => {
    if (!held || e.touches.length !== 2) return;
    if (e.cancelable) e.preventDefault();
    to((held.zoom * apart(e)) / held.apart);
  };
  const up = (e: TouchEvent) => {
    if (e.touches.length < 2) held = null;
  };
  const off = (e: Event) => {
    if (held) e.preventDefault();
  };
  const heard: [string, (e: never) => void][] = [["touchstart", down], ["touchmove", move], ["touchend", up], ["touchcancel", up], ["gesturestart", off], ["gesturechange", off]];
  for (const [name, hear] of heard) document.addEventListener(name, hear as EventListener, { passive: false, capture: true });
  return () => heard.forEach(([name, hear]) => document.removeEventListener(name, hear as EventListener, { capture: true }));
}

type Decode = (img: Image, opts?: DecodeOpts) => string;
/** How many dots across a picture is read at. */
export const PAD = 1080;

/**
 * What is read by turns: the whole square that is on the screen every other time (a code held up to the camera fills it), and
 * between, its middle larger. A small code's squares can fall between the camera's dots at one size, and not at the next
 * (measured on drawn rooms: each size misses some that another reads).
 */
const TURNS = [1, 1.5, 1, 1.75];
/** ...and a code that was found, but is too small to read, once more by itself, this much larger. */
const ALONE = 7;

/**
 * One look at the picture: what a code in it says, or null. From the sofa a TV's code is less than two of the camera's dots to
 * each of its squares: that is enough this way, and took more than three before.
 */
export function look(video: HTMLVideoElement, cut: number, turn: number, pad: CanvasRenderingContext2D, decode: Decode): string | null {
  const w = video.videoWidth;
  const h = video.videoHeight;
  const read = (x: number, y: number, side: number, n: number) => {
    let box: { x: number; y: number; width: number; height: number } | null = null;
    pad.drawImage(video, x, y, side, side, 0, 0, n, n);
    try {
      return { text: decode(pad.getImageData(0, 0, n, n), { pointsOnDetect: (points, said) => void (typeof said !== "string" && (box = points.boundingBox)) }), box };
    } catch {
      // no code in it, or one that can't be read
      return { text: null, box };
    }
  };
  const side = Math.min(w, h) / cut / TURNS[turn % TURNS.length];
  const x = (w - side) / 2;
  const y = (h - side) / 2;
  const { text, box } = read(x, y, side, PAD);
  if (text !== null || !box) return text;
  const one = closer(box, { x, y, side }, { w, h });
  return read(one.x, one.y, one.side, Math.min(PAD, Math.round(one.side * ALONE))).text;
}

/** Where in the camera's picture (`w` by `h`) a code is that was found at `box` in the square read from it, with the white round it. */
export function closer(box: { x: number; y: number; width: number; height: number }, from: { x: number; y: number; side: number }, { w, h }: { w: number; h: number }) {
  const dot = from.side / PAD;
  const side = Math.min(w, h, Math.max(box.width, box.height) * dot * 1.5 + 16);
  const inside = (at: number, most: number) => Math.max(0, Math.min(most - side, at - side / 2));
  return { x: inside(from.x + (box.x + box.width / 2) * dot, w), y: inside(from.y + (box.y + box.height / 2) * dot, h), side };
}
