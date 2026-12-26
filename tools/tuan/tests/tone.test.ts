// 帮你提亮 (T178): what's done to a picture taken in the dark (src/engine/tone.ts), and which square of it is in the frame
// (src/engine/framing.ts). Pictures made of numbers here; how real ones come out was looked at in a browser.
import { describe, expect, it } from "vitest";
import { given, middleOf, moved, settled, sideOf, turnedOn, turnedSize, zoomed, ZOOM_MAX, type Framing } from "../src/engine/framing";
import { toned, toneOf } from "../src/engine/tone";

type Dot = readonly [number, number, number];
/** A picture of a dish by the window: a cream tablecloth, a wooden board, something red-brown on a white plate, a dark corner. */
const DISH: Dot[] = Array.from({ length: 64 * 64 }, (_, at) => {
  const [x, y] = [at % 64, Math.floor(at / 64)];
  const shade = 0.82 + 0.18 * Math.sin((x * 7 + y * 13) / 9);
  const from = (r: number, g: number, b: number): Dot => [r * shade, g * shade, b * shade];
  const far = Math.hypot(x - 34, y - 34);
  if (far < 13) return from(168, 84, 46);
  if (far < 24) return from(240, 238, 234);
  if (x < 14 && y < 18) return from(30, 28, 26);
  return y > 44 ? from(176, 128, 78) : from(214, 208, 196);
});
const picture = (change: (dot: Dot) => Dot = (dot) => dot): Uint8ClampedArray => Uint8ClampedArray.from(DISH.flatMap((dot) => [...change(dot), 255]));
const lightOf = (r: number, g: number, b: number): number => 0.2126 * r + 0.7152 * g + 0.0722 * b;
/** How light its middle dot is, and how yellow the plate (its red over its blue). */
function look(dots: Uint8ClampedArray): { middle: number; plate: number } {
  const lights = Array.from({ length: dots.length / 4 }, (_, at) => lightOf(dots[at * 4], dots[at * 4 + 1], dots[at * 4 + 2])).sort((a, b) => a - b);
  const plate = DISH.flatMap((dot, at) => (dot[2] > 190 ? [at * 4] : []));
  return { middle: lights[lights.length >> 1], plate: plate.reduce((sum, at) => sum + dots[at], 0) / plate.reduce((sum, at) => sum + dots[at + 2], 0) };
}
const lit = (dots: Uint8ClampedArray, asked = false): Uint8ClampedArray => {
  const tone = toneOf(dots, asked);
  if (tone) toned(dots, tone);
  return dots;
};

describe("a picture made as light as it should be", () => {
  it("leaves one that's light enough alone, and one on black", () => {
    expect(toneOf(picture())).toBeNull();
    expect(toneOf(picture(([r, g, b]) => [r * 0.92, g * 0.92, b * 0.92]))).toBeNull();
    // (jewelry on black velvet: a third of it and more is black)
    expect(toneOf(Uint8ClampedArray.from(DISH.flatMap((dot, at) => (Math.hypot((at % 64) - 34, Math.floor(at / 64) - 34) < 24 ? [...dot, 255] : [6, 6, 8, 255]))))).toBeNull();
    // (one color all over; nothing to be seen in it)
    expect(toneOf(picture(() => [40, 140, 90]))).toBeNull();
    expect(toneOf(new Uint8ClampedArray(64 * 64 * 4).fill(3))).toBeNull();
  });

  it("brings one taken in the dark near to how it is by the window", () => {
    const day = look(picture()).middle;
    for (const share of [0.55, 0.42, 0.3]) {
      const dark = picture(([r, g, b]) => [r * share, g * share, b * share]);
      const before = look(dark).middle;
      const after = look(lit(dark)).middle;
      expect(after, `at ${share}`).toBeGreaterThan(before * 1.4);
      expect(Math.abs(after - day), `at ${share}`).toBeLessThan(45);
    }
  });

  it("takes the lamp's yellow off what should be white, and leaves what's brown brown", () => {
    const lamp = picture(([r, g, b]) => [r * 0.62, g * 0.53, b * 0.4]);
    expect(look(lamp).plate).toBeGreaterThan(1.5);
    const after = lit(lamp);
    expect(look(after).plate).toBeLessThan(1.25);
    const [r, , b] = after.slice((34 * 64 + 34) * 4);
    expect(r).toBeGreaterThan(b * 1.8);
    // (light enough, but a lamp's: that alone is mended)
    const kitchen = picture(([r, g, b]) => [r, g * 0.9, b * 0.7]);
    expect(toneOf(kitchen)).not.toBeNull();
    expect(look(lit(kitchen)).plate).toBeLessThan(1.3);
  });

  it("takes the haze off, and makes nothing darker than something that was darker", () => {
    const haze = picture(([r, g, b]) => [r * 0.42 + 66, g * 0.42 + 66, b * 0.42 + 66]);
    const tone = toneOf(haze)!;
    expect(tone).not.toBeNull();
    for (const channel of tone) for (let value = 1; value < 256; value++) expect(channel[value]).toBeGreaterThanOrEqual(channel[value - 1]);
    // (from its darkest to its lightest is much further)
    const lights = Array.from(haze.filter((_, at) => at % 4 === 1));
    const span = (all: number[]): number => Math.max(...all) - Math.min(...all);
    expect(span(lights.map((one) => tone[1][one]))).toBeGreaterThan(span(lights) * 1.6);
  });

  it("asked for, makes any lighter: one that's light enough too", () => {
    for (const change of [undefined, ([r, g, b]: Dot): Dot => [r * 0.4, g * 0.4, b * 0.4]]) {
      const before = look(picture(change)).middle;
      expect(look(lit(picture(change), true)).middle).toBeGreaterThan(before + 10);
    }
  });
});

describe("the square of a picture that's in the frame", () => {
  const wide = { width: 1600, height: 1000 };
  const whole = middleOf(wide);

  it("is as large as fits, in the middle, to begin with", () => {
    expect(whole).toEqual({ turn: 0, zoom: 1, x: 800, y: 500 });
    expect(sideOf(wide, whole)).toBe(1000);
    expect([turnedSize(wide, 1), turnedSize(wide, 2)]).toEqual([{ width: 1000, height: 1600 }, wide]);
  });

  it("moves as the finger does, and never leaves any of the frame empty", () => {
    // (a finger a tenth of the frame to the right brings a hundred dots of the left)
    expect(moved(wide, whole, 0.1, 0)).toMatchObject({ x: 700, y: 500 });
    expect(settled(wide, moved(wide, whole, 5, 5))).toMatchObject({ x: 500, y: 500 });
    expect(settled(wide, { ...whole, zoom: 9 }).zoom).toBe(ZOOM_MAX);
    expect(settled(wide, { ...whole, zoom: 0.3 })).toEqual(whole);
    // (past the edge it gives a third of the way)
    expect(given(wide, { ...whole, x: 200 }).x).toBe(400);
    expect(given(wide, { ...whole, x: 800 })).toEqual(whole);
  });

  it("is made larger around what's between the fingers", () => {
    const at = { x: 0.25, y: 0.75 };
    const place = (one: Framing) => ({ x: one.x + (at.x - 0.5) * sideOf(wide, one), y: one.y + (at.y - 0.5) * sideOf(wide, one) });
    const before = { ...whole, x: 700 };
    const after = zoomed(wide, before, 2.5, at);
    expect(sideOf(wide, after)).toBe(400);
    expect(place(after).x).toBeCloseTo(place(before).x);
    expect(place(after).y).toBeCloseTo(place(before).y);
  });

  it("turned four times is as it was, what's in the middle staying there", () => {
    const start = settled(wide, { turn: 0, zoom: 2, x: 400, y: 300 });
    const once = turnedOn(wide, start);
    expect(once).toEqual({ turn: 1, zoom: 2, x: 700, y: 400 });
    expect(turnedOn(wide, turnedOn(wide, turnedOn(wide, once)))).toEqual(start);
  });
});
