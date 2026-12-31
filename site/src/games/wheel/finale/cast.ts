import { guestPics, type Ctx } from "../../posterKit";
import { minisOf, sitter } from "../../../online/table/sitterPicture";
import { TUCKED } from "../../../online/table/mood";
import { CROWN, type Moods } from "../../../online/table/moods";
import type { Hat } from "../../../shared/looks";
import type { SeatView } from "../../../shared/protocol";
import { ringOf } from "../../../shared/wheelSpin";
import { NIGHT, type Face } from "../face";
import { STAND, type Doing } from "./director";
import type { Star } from "./plan";

/**
 * 命运转盘 · the end of the night: what goes on the stage. Everybody as they look at the table (骰子团子 in their
 * colour, or their own 公仔), once for each thing they do up there, on a canvas both kinds of picture take from;
 * and the disc's face while it is the stage's floor.
 */

/** Somebody, as they look: a seat at an online table, or a player on one phone. */
export type Guest = Star & { c: number; h?: Hat | null; seat?: SeatView };

export const DOING: readonly Doing[] = ["happy", "wow", "cheer", "wave"];
/** how a person stands in their square: this much of it wide, their feet this far down */
export const BOX = 0.92;
export const FEET = 0.04 + 0.867 * BOX;
export type Figure = { /** the four of them side by side */ sheet: HTMLCanvasElement; cell: number; /** the crown where their head has it, in a square of the same size */ crown: HTMLCanvasElement | null };

export type Cast = { guests: Guest[]; /** null till their pictures are here */ figures: Figure[] | null; face: Face | null };

/** `large`: whom the eye goes right up to. */
export function castOf(guests: Guest[], large: readonly number[], crowned: readonly number[]): Cast {
  const cast: Cast = { guests, figures: null, face: floorOf(guests) };
  void (async () => {
    const [pics, minis] = await Promise.all([
      guestPics(guests.flatMap((g) => DOING.map((mood) => ({ c: g.c, h: g.h, mood })))),
      minisOf(guests.flatMap((g) => (g.seat ? [g.seat] : []))).catch(() => new Map<string, Moods | null>()),
    ]);
    cast.figures = guests.map((g, i) => {
      const cell = large.includes(i) ? 440 : 232;
      const sheet = document.createElement("canvas");
      sheet.width = cell * DOING.length;
      sheet.height = cell;
      const ctx = sheet.getContext("2d")!;
      ctx.imageSmoothingQuality = "high";
      const mini = g.seat && minis.get(g.seat.id);
      const own = crowned.includes(i);
      DOING.forEach((doing, k) => {
        // (a crown has no room for a tall hat beside it)
        const h = own && doing === "cheer" && g.h && TUCKED.includes(g.h) ? null : g.h;
        sitter(ctx, pics, { c: g.c, h }, mini, doing, false, (k + 0.5) * cell, FEET * cell, BOX * cell, "line");
      });
      return { sheet, cell, crown: own ? crownFor(cell, pics("hat-crown"), mini) : null };
    });
    // (a picture that didn't come: the stage does without the people, and the words say it all)
  })().catch(() => {});
  return cast;
}

function crownFor(cell: number, crown: HTMLImageElement, mini: Moods | null | undefined) {
  const c = document.createElement("canvas");
  c.width = c.height = cell;
  const g = c.getContext("2d")!;
  g.imageSmoothingQuality = "high";
  const size = BOX * cell;
  const top = FEET * cell - size * 0.867;
  if (!mini) g.drawImage(crown, (cell - size) / 2, top, size, size);
  else {
    const k = size * CROWN.size;
    g.drawImage(crown, (cell - k) / 2, top + size * (mini.top + CROWN.sink) - k * CROWN.head, k, k);
  }
  return c;
}

const DEG = Math.PI / 180;
const fade = (g: Ctx, hex: string, R: number, stops: [number, number][]) => {
  const paint = g.createRadialGradient(0, 0, 0, 0, 0, R);
  for (const [at, a] of stops) paint.addColorStop(at, `${hex}${Math.round(a * 255).toString(16).padStart(2, "0")}`);
  return paint;
};

/** The floor: night in the middle, everybody's own colour running in from the rim, and a ring where they stand. */
export function floorOf(guests: readonly { color: string }[], size = 1024): Face {
  const list = guests.length ? guests : [{ color: "#8c86ff" }];
  const ring = ringOf(list.map(() => 1));
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const g = canvas.getContext("2d")!;
  const R = size / 2;
  g.translate(R, R);
  g.fillStyle = "#231552";
  g.beginPath();
  g.arc(0, 0, R, 0, 7);
  g.fill();
  list.forEach((who, i) => {
    const half = (ring.wide[i] / 2) * DEG;
    const at = (ring.mid[i] - 90) * DEG;
    g.beginPath();
    g.moveTo(0, 0);
    g.arc(0, 0, R, at - half, at + half);
    g.closePath();
    g.fillStyle = fade(g, who.color, R, [[0.15, 0.12], [0.42, 0.34], [0.8, 0.86], [0.95, 1], [1, 0.8]]);
    g.fill();
    // where they stand
    const x = Math.cos(at) * STAND * R;
    const y = Math.sin(at) * STAND * R;
    g.fillStyle = `${NIGHT}66`;
    g.beginPath();
    g.arc(x, y, Math.min(0.2, STAND * Math.sin(Math.min(half, 1.2)) * 0.86) * R, 0, 7);
    g.fill();
    g.lineWidth = R * 0.012;
    g.strokeStyle = "#ffffffb0";
    g.stroke();
  });
  // little lights set in the floor
  const lights = Math.max(24, list.length * 4);
  g.fillStyle = "#fff4cf";
  for (let i = 0; i < lights; i++) {
    const a = (i / lights) * 2 * Math.PI;
    g.globalAlpha = i % 2 ? 0.9 : 0.45;
    g.beginPath();
    g.arc(Math.cos(a) * R * 0.932, Math.sin(a) * R * 0.932, R * 0.0095, 0, 7);
    g.fill();
  }
  g.globalAlpha = 1;
  return { canvas, ring, colors: list.map((x) => x.color), spots: list.map(() => ({ y: 0.5, d: 0, w: 0, off: [0] })) };
}
