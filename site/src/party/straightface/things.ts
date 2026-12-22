/**
 * 一本正经's things (scripts/art/serious.py draws them, public/art/v1/prop keeps them): the dictionary
 * everyone is dealt, the lectern, the gavel, the one tag, what a face puts on, and 骰子团子 playing each
 * part. The numbers say where a thing's middle is, as a share of its picture, so the page can put a face
 * on the cover or a second on the lectern without measuring anything.
 */
import { prop, warm } from "../../ui/props";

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
} as const;

/** 骰子团子 in each part, and how the judge and the best bluffer take the verdict. */
export const CAST = {
  judge: prop("part-judge"),
  honest: prop("part-honest"),
  bluffer: prop("part-bluffer"),
  right: prop("judge-right"),
  fooled: prop("judge-fooled"),
  master: prop("bluffer-master"),
} as const;

/** Ask for a game's pictures as it opens, so that the first book isn't a grey one. */
export function warmThings() {
  warm(["dict-cover", "dict-foil", "dict-page", "lectern", "gavel", "block", "suspect", "wig", "halo", "moustache", "part-judge"]);
}
/** Those the verdict needs, asked for while someone is still explaining. */
export function warmVerdict() {
  warm(["part-honest", "part-bluffer", "judge-right", "judge-fooled", "bluffer-master"]);
}

/** What a face puts on: the judge's wig, the honest one's halo, a bluffer's moustache, the judge's tag. */
export type Costume = "judge" | "honest" | "bluffer" | "suspect";
