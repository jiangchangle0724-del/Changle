/**
 * 流氓十三张's pictures (docs/ART.md, drawn by scripts/art/rogue.py): each way of playing a card is a
 * little scene 骰子团子 acts out, and everyone at the table is a 团子 in their own colour, in a few moods.
 * Phones keep a picture for a year (public/_headers): one drawn again goes in a new folder, named here.
 */
import type { Rank, Rule } from "../data/rogue13";
import { PLACES } from "./roguePlaces";

export const ROGUE_ART = "/art/v1/rogue";
/** The cards drawn again since: 陪酒 has been 小姐 herself since Dec 24 (scripts/art/rogue_lady.py). */
const AGAIN: Record<string, string> = { buddy: "/art/v2/rogue" };

/** Each rank's own colour: the picture's floor and wall on its card, and its lamp on the table. */
export const RANK_COLOR: Record<Rank, string> = {
  A: "#ff6b5e",
  "2": "#ff8fbe",
  "3": "#a3dc34",
  "4": "#ffb82e",
  "5": "#2ed3d9",
  "6": "#ff8c42",
  "7": "#b072ff",
  "8": "#5b9bff",
  "9": "#f5df3b",
  "10": "#e765f0",
  J: "#4be38f",
  Q: "#8c86ff",
  K: "#d8274f",
};

/** Where the floor is on a card, and how big the actor stands, in shares of the card's width (cqw). */
const FLOOR = 84;
const TALL = 46;
/** how far down a picture may reach before it stands on the rule's name */
const WORDS = 96;

/** A picture's place on its card: left and top of it and its width, in cqw. */
export type Place = { x: number; y: number; w: number };
export type Scene = { actor: string; shade: string; at: Place; under: Place };

/**
 * A way's scene, by the rule's id (data/rogue13.ts); a way the table wrote itself has the one with the
 * pencil. The actor and its shadow are two pictures: the actor may lean out over the card's edge (never
 * further than a tenth of the card), its shadow stays in the window. `small`: a card to be recognized,
 * where the picture is nearly all there is.
 */
export function sceneOf(rule: Pick<Rule, "id">, small = false): Scene {
  const id = rule.id in PLACES ? rule.id : "custom";
  const [a, s] = PLACES[id] ?? [[-0.75, 1.3, 1.5, 1.35], [-1, 0.5, 2, 1]];
  const side = Math.max(-a[0], a[0] + a[2]);
  const u = small ? Math.min(74, 118 / a[1], 62 / Math.min(side, 1.05)) : Math.min(TALL, (FLOOR + 11) / a[1], 60 / side);
  const floor = small ? 114 : FLOOR;
  // (whatever stands in front of the floor's line stays clear of the words)
  const lift = small ? 0 : Math.max(0, floor + (a[3] - a[1]) * u - WORDS);
  const put = ([l, t, w]: readonly number[]): Place => ({ x: 50 + l * u, y: floor - t * u - lift, w: w * u });
  const from = AGAIN[id] ?? ROGUE_ART;
  return { actor: `${from}/card/${id}.webp`, shade: `${from}/shade/${id}.webp`, at: put(a), under: put(s) };
}

/** How a 团子 at the table can look. */
export type Mood = "idle" | "blink" | "wow" | "cheer" | "tipsy" | "drunk" | "drink" | "cup" | "nose";
export const seatArt = (color: number, mood: Mood) => `${ROGUE_ART}/seat/${color}-${mood}.webp`;

/** Pictures already asked for, held so the browser keeps them at hand. */
const held = new Map<string, HTMLImageElement>();
/** Fetch a picture before it is needed, so a card never turns up blank. */
export function warm(src: string) {
  if (typeof Image === "undefined" || held.has(src)) return;
  const img = new Image();
  img.decoding = "async";
  img.src = src;
  held.set(src, img);
}
