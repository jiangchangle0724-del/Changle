// What the hands do in each move: open, a fist, a pointing finger, a thumb up, two fingers. The poses
// (coach/*moves.ts) say where a hand is and which way its palm faces; this says its shape, for both
// hands or each, and by the count when it changes in the middle of a move. Unlisted: open.
import type { Doing } from "../coach/moves";

export type HandShape = "open" | "fist" | "point" | "thumb" | "vee";
export const HAND_SHAPES: readonly HandShape[] = ["open", "fist", "point", "thumb", "vee"];

type Pair = HandShape | [R: HandShape, L: HandShape];
const HANDS: Record<string, Pair | [count: number, Pair][]> = {
  "march-clap": "open",
  "cross-step": "fist",
  "heel-tap": "fist",
  "side-lunge-punch": "fist",
  "horse-ride": "fist",
  "horse-lasso": "fist",
  "sexy-lady": "fist",
  "disco-point": [[1, "point"], [5, "open"]],
  "gangnam-bounce": "fist",
  "hey-point": "point",
  "gangnam-pose": ["vee", "fist"],
  "macarena-arms": [[1, "open"], [5, "fist"]],
  "macarena-hips": "fist",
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

/** The two hands at a beat position (p: 0 is count 1). */
export function handsOf(d: Doing, p: number): [HandShape, HandShape] {
  if (d.kind === "invite") return ["point", "fist"];
  const h = d.kind === "move" ? HANDS[d.id] : d.kind === "cheer" ? "vee" : undefined;
  if (!h) return ["open", "open"];
  let pair: Pair = "open";
  if (typeof h === "string") pair = h;
  else if (typeof h[0] === "string") pair = h as [HandShape, HandShape];
  else {
    // (it starts to change a little before its count, to be there on it)
    const count = ((((p + 0.2) % 8) + 8) % 8) + 1;
    const list = h as [number, Pair][];
    pair = list[0]![1];
    for (const [from, v] of list) if (count >= from) pair = v;
  }
  return typeof pair === "string" ? [pair, pair] : pair;
}
/** The moves listed (for the tests). */
export const handedMoves = (): string[] => Object.keys(HANDS);
