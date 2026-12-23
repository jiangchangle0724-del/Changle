// What the hands do in each move: open, flat for a clap, a fist, a pointing finger, a thumb up, two
// fingers, holding a hip. The poses (coach/*moves.ts) say where a hand is and which way its palm faces;
// this says its shape, for both hands or each, and by the count when it changes in the middle of a move.
// Unlisted: open. The teachers have fingers for all of them (fingers.ts); a player's 团子, five mittens.
import type { Doing } from "../coach/moves";
import type { Grip } from "./fingers";

export type HandShape = "open" | "fist" | "point" | "thumb" | "vee";
export const HAND_SHAPES: readonly HandShape[] = ["open", "fist", "point", "thumb", "vee"];
const MITTEN: Record<Grip, HandShape> = { heart: "open", open: "open", flat: "open", easy: "open", hold: "fist", fist: "fist", point: "point", thumb: "thumb", vee: "vee" };

type Pair = Grip | [R: Grip, L: Grip];
const HANDS: Record<string, Pair | [count: number, Pair][]> = {
  "clap-2x": "flat",
  "march-clap": "flat",
  "cross-step": "fist",
  "heel-tap": "hold",
  "side-lunge-punch": "fist",
  "horse-ride": "fist",
  "horse-lasso": "fist",
  "sexy-lady": "fist",
  "disco-point": [[1, "point"], [5, "open"]],
  "gangnam-bounce": "fist",
  "hey-point": "point",
  "gangnam-pose": ["vee", "fist"],
  "macarena-arms": [[1, "flat"], [5, ["easy", "flat"]], [6, "easy"]],
  "macarena-hips": [[1, "easy"], [8, "flat"]],
  "gee-shiver": "easy",
  "ny-circle": [[1, "open"], [7, "easy"]],
  "aini-heart": "heart",
  "zx-travel-clap": "flat",
  "apt-headphones": [[1, "open"], [4, "flat"], [6, "hold"]],
  "kms-bow": ["fist", "open"],
  "zx-swing": "fist",
  "zx-oath": "fist",
  "zx-reach-pull": [[1, "open"], [3, "fist"], [5, "open"], [7, "fist"]],
  "apt-stack": "fist",
  "apt-drum": [[1, "fist"], [4, "open"], [5, "fist"], [8, "open"]],
  "apt-climb": [[1, "fist"], [5, "open"]],
  "cupid-kick": "fist",
  "cupid-walk": "fist",
  "cha-cha": "fist",
  "cha-stomp-r": "fist",
  "cha-stomp-l": "fist",
  "cha-stomp2-r": "fist",
  "cha-stomp2-l": "fist",
  "cha-hop": "fist",
  "cha-hop2": "fist",
  "cha-hops": "fist",
  "cha-freeze": "vee",
  "cha-charlie": "open",
  "ymca-pump": "fist",
  "wm-watch": "point",
  "wm-whip": [[1, "fist"], [5, "open"]],
  "wm-whip2": [[1, "fist"], [5, "open"]],
  "wm-bop": "fist",
  "wm-yule": "fist",
  "ketchup-hands": [[1, "open"], [5, "thumb"], [7, "fist"]],
  "gee-groove": "fist",
  "hc-bounce": "fist",
  "hc-hero": [[1, "open"], [5, ["fist", "fist"]]],
  "gj-beckon": ["fist", "open"],
  "ny-gongxi": ["fist", "open"],
  "ny-thumbs": "thumb",
  "ny-swagger": "fist",
  "ny-shout": [[1, "open"], [5, "fist"]],
  "ny-drum": "fist",
  "ny-ribbon": "fist",
  "ny-lantern": "fist",
  "ny-knock": "fist",
  "ny-dumpling": ["point", "open"],
  "ny-toast": "fist",
};

/** The two hands at a beat position (p: 0 is count 1), as a teacher makes them. */
export function gripsOf(d: Doing, p: number): [Grip, Grip] {
  if (d.kind === "invite") return ["open", "hold"];
  if (d.kind === "idle") return ["easy", "easy"];
  if (d.kind === "clap") return ["flat", "flat"];
  const h = d.kind === "move" ? HANDS[d.id] : d.kind === "cheer" ? "vee" : undefined;
  if (!h) return ["open", "open"];
  let pair: Pair = "open";
  if (typeof h === "string") pair = h;
  else if (typeof h[0] === "string") pair = h as [Grip, Grip];
  else {
    // (it starts to change a little before its count, to be there on it)
    const count = ((((p + 0.2) % 8) + 8) % 8) + 1;
    const list = h as [number, Pair][];
    pair = list[0]![1];
    for (const [from, v] of list) if (count >= from) pair = v;
  }
  return typeof pair === "string" ? [pair, pair] : pair;
}
/** And as a 团子 does. */
export function handsOf(d: Doing, p: number): [HandShape, HandShape] {
  if (d.kind === "invite") return ["point", "fist"];
  const [r, l] = gripsOf(d, p);
  return [MITTEN[r], MITTEN[l]];
}
/** The moves listed (for the tests). */
export const handedMoves = (): string[] => Object.keys(HANDS);
