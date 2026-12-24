/**
 * 一本正经's things (scripts/art/serious.py draws them, public/art/v1/prop keeps them): the dictionary
 * everyone is dealt, the lectern, the gavel, the one tag, what a face puts on, and 骰子团子 playing each
 * part. The numbers say where a thing's middle is, as a share of its picture, so the page can put a face
 * on the cover or a second on the lectern without measuring anything.
 */
import { prop, warm } from "../../ui/props";
import { warmSong } from "./song";

export const THING = {
  cover: prop("dict-cover"),
  foil: prop("dict-foil"),
  page: prop("dict-page"),
  lectern: prop("lectern"),
  gavel: prop("gavel"),
  block: prop("block"),
  suspect: prop("suspect"),
  wig: prop("wig"),
  halo: prop("halo"),
  moustache: prop("moustache"),
  mortar: prop("mortar"),
} as const;

/** 骰子团子 in each part (the two that stand out of a book as big as the screen, drawn that big), and how the judge and the best bluffer take the verdict. */
export const CAST = {
  judge: prop("part-judge"),
  honest: prop("part-honest-big"),
  bluffer: prop("part-bluffer-big"),
  right: prop("judge-right"),
  fooled: prop("judge-fooled"),
  master: prop("bluffer-master"),
  caught: prop("bluffer-caught"),
} as const;

/** Ask for a game's pictures and its type as it opens, so that the first book isn't a grey one. */
export function warmThings() {
  warmSong();
  warm(["dict-cover", "dict-foil", "dict-page", "lectern", "gavel", "block", "suspect", "wig", "halo", "moustache", "part-judge"]);
}
/** …and for somebody alone (SoloStraightFace.tsx), who has no lectern and no tag: what is seen first is asked for first. */
export function warmSolo() {
  warmSong();
  warm(["dict-page", "gavel", "block", "dict-cover", "dict-foil", "wig", "halo", "moustache"]);
}
/** Those the verdict needs, asked for while someone is still explaining. */
export function warmVerdict() {
  warm(["part-honest-big", "part-bluffer-big", "judge-right", "judge-fooled", "bluffer-master", "bluffer-caught", "mortar"]);
}

/** What a face puts on: the judge's wig, the honest one's halo, a bluffer's moustache; at the end, the first in the dictionary's cap. */
export type Costume = "judge" | "honest" | "bluffer" | "winner";
export const COSTUME: Record<Costume, string> = { judge: THING.wig, honest: THING.halo, bluffer: THING.moustache, winner: THING.mortar };
