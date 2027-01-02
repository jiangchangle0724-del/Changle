// What a costume is made of, as data: which stuff and colour each thing is, and everything else about it that isn't its shape
// (outfits.ts has them; teacher.ts puts them on).
import type { Texture } from "three";
import type { Fit } from "./body";
import type { Pattern } from "./weave";

export type Stuff = "plain" | "skin" | "hair" | "cloth" | "knit" | "metal" | "glow" | "satin" | "denim" | "sequin";

export interface Paint {
  color: string;
  stuff?: Stuff;
  finish?: readonly [number, number, number];
  /** what's all over it: which pattern, its colour, how big one of it is (m), how much of the colour (1) */
  all?: readonly [Pattern, string, number, number?];
}

/** Everything about one costume that isn't its shape. */
export interface Attire {
  /** each colour of the suit's file */
  dye: Record<string, string | Paint>;
  fit?: Fit;
  /** hair that runs into another colour from so far along to its tips */
  tips?: readonly [color: string, from: number, to: number, much: number];
  eyes?: string;
  brows?: string;
  lips?: readonly [color: string, much: number];
  /** what's on the eyelids, and little stones under the eyes */
  shadow?: readonly [color: string, much: number];
  gems?: string;
  /** brows how thick (1: hers), how arched; a line along the lashes and its wing (m); the cheeks; freckles */
  browed?: number;
  arch?: number;
  liner?: readonly [much: number, wing: number];
  blush?: readonly [color: string, much: number];
  freckles?: number;
  /** a stripe down the sleeves and the legs (its colour; which lines: 1 one, 2 two, 3 a wide one and a thin one) */
  stripe?: string;
  lines?: 1 | 2 | 3;
  /** what's on the chest: where (m up), how wide */
  print?: Texture | null;
  printAt?: readonly [up: number, wide: number];
}
