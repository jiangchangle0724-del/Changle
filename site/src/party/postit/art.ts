import type { Vec3 } from "./paper/engine";
import { rgb } from "./paper/engine";

/** This game's own pictures (scripts/art/postit.py): a figure for every deck, the pads and the single notes. */
export const POSTIT_ART = "/art/v1/postit";
/** A deck's figure, by the deck's id; "mix" is the mixed bag, "own" (and own-…, own.ts) the words you write yourselves. */
export const deckArt = (id: string) => `${POSTIT_ART}/deck-${id.startsWith("own-") ? "own" : id}.webp`;

/** The colours the paper comes in. */
export type PaperColor = "lemon" | "pink" | "aqua" | "lime" | "peach" | "lilac";
export const padArt = (c: PaperColor) => `${POSTIT_ART}/pad-${c}.webp`;
export const noteArt = (c: PaperColor) => `${POSTIT_ART}/note-${c}.webp`;

/** The same colours for the paper drawn live (paper/engine.ts), under the pictures' light. */
const LIVE: Record<PaperColor, string> = { lemon: "#fbe13f", pink: "#ff9ac1", aqua: "#72dcf4", lime: "#bfee58", peach: "#ffb765", lilac: "#c9b0ff" };
export const paperRgb = (c: PaperColor): Vec3 => rgb(LIVE[c]);
export const paperHex = (c: PaperColor) => LIVE[c];

/** Each deck's pad: the colour its figure stands out on. */
const PAD: Record<string, PaperColor> = {
  animals: "lemon", food: "lime", act: "pink", people: "aqua", places: "peach", things: "lilac", movies: "aqua", childhood: "pink",
  spicy: "lime", "good-times": "lemon", funny: "lilac", office: "peach", xmas: "aqua", nye: "peach", cny: "lemon",
  vancouver: "aqua", china: "lemon", japan: "pink", korea: "peach", "southeast-asia": "lemon", india: "peach", "middle-east": "lilac",
  italy: "lime", france: "pink", latin: "aqua", canada: "lime", mix: "lemon", "own-new": "lime",
};
/** (one of your own says its colour in its id: own-pink-x7k2) */
export const padOf = (deck: string): PaperColor => {
  const own = deck.startsWith("own-") ? (deck.split("-")[1] as PaperColor) : null;
  return own && own in LIVE ? own : (PAD[deck] ?? "lemon");
};

/** The note each player's 团子 wears online, by its colour (shared/looks.ts, SEAT_COLORS): one it stands out on. */
const WORN: PaperColor[] = ["lemon", "pink", "aqua", "lemon", "lime", "lilac", "aqua", "peach", "pink", "aqua", "lime", "peach", "lilac", "lemon", "aqua", "pink", "aqua", "peach", "lemon", "lemon"];
export const paperOn = (color: number): PaperColor => WORN[((color % WORN.length) + WORN.length) % WORN.length];

/** The 团子 of a colour holding still for its note. */
export const whoArt = (color: number) => `${POSTIT_ART}/who-${((color % WORN.length) + WORN.length) % WORN.length}.webp`;

/** A picture to draw with, or null if it never came. */
export const load = (src: string) =>
  new Promise<HTMLImageElement | null>((done) => {
    const img = new Image();
    img.onload = () => done(img);
    img.onerror = () => done(null);
    img.src = src;
  });

/** Pictures asked for ahead of time, held so the browser keeps them at hand. */
const held = new Map<string, HTMLImageElement>();
export function warm(...srcs: string[]) {
  if (typeof Image === "undefined") return;
  for (const src of srcs) {
    if (held.has(src)) continue;
    const img = new Image();
    img.decoding = "async";
    img.src = src;
    held.set(src, img);
  }
}
