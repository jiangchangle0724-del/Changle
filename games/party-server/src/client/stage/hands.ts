// What the hands do in each move: open, flat for a clap, a fist, a pointing finger, a thumb up, two
// fingers, holding a hip. The poses (coach/*moves.ts) say where a hand is and which way its palm faces;
// this says its shape, for both hands or each, and by the count when it changes in the middle of a move.
// Unlisted: open. The teachers have fingers for all of them (fingers.ts); a player's 团子, five mittens.
import { EXERCISE_HELD } from "../../shared/exercise";
import type { Doing } from "../coach/moves";
import type { Grip } from "./fingers";

export type HandShape = "open" | "fist" | "point" | "thumb" | "vee";
export const HAND_SHAPES: readonly HandShape[] = ["open", "fist", "point", "thumb", "vee"];
const MITTEN: Record<Grip, HandShape> = { heart: "open", open: "open", flat: "open", easy: "open", hold: "fist", fist: "fist", point: "point", thumb: "thumb", vee: "vee" };

type Pair = Grip | [R: Grip, L: Grip];
/** the school exercises' hands: each figure's, and for the one started to the right (`…-r`) the two changed over */
const bothWays = (list: Record<string, Pair | [count: number, Pair][]>): typeof list => {
  const other = (p: Pair): Pair => (typeof p === "string" ? p : [p[1], p[0]]);
  return {
    ...list,
    ...Object.fromEntries(Object.entries(list).flatMap(([id, h]) => (EXERCISE_HELD[`${id}-r`] ? [[`${id}-r`, typeof h === "string" ? h : (h as [number, Pair][]).map(([c, p]): [number, Pair] => [c, other(p)])]] : []))),
  };
};
const HANDS: Record<string, Pair | [count: number, Pair][]> = {
  // the real steps (coach/basics.ts)
  march: "easy",
  "walk-swing": "easy",
  "side-step-touch": [[1, "easy"], [2, "flat"], [3, "easy"], [4, "flat"], [5, "easy"], [6, "flat"], [7, "easy"], [8, "flat"]],
  "side-close": [[1, "open"], [4, "flat"], [5, "open"], [8, "flat"]],
  grapevine: [[1, "easy"], [4, "flat"], [5, "easy"], [8, "flat"]],
  "k-step": [[1, "easy"], [2, "flat"], [3, "easy"], [4, "flat"], [5, "easy"], [6, "flat"], [7, "easy"], [8, "flat"]],
  "walk-kick": [[1, "easy"], [4, "open"], [5, "easy"], [8, "flat"]],
  "step-knee-lift": [[1, "open"], [2, "fist"], [3, "open"], [4, "fist"], [5, "open"], [6, "fist"], [7, "open"], [8, "fist"]],
  "leg-curl": "fist",
  "hip-bump": "hold",
  "rocking-chair": [[1, "flat"], [3, "fist"], [4, "flat"], [7, "fist"], [8, "flat"]],
  charleston: "flat",
  skater: "easy",
  "cha-side": "easy",
  "cha-basic": "easy",
  "salsa-side": "easy",
  wipe: "flat",
  "arm-roll": [[1, "fist"], [4, "open"], [5, "fist"], [8, "open"]],
  "disco-fever": [[1, ["point", "hold"]], [5, ["hold", "point"]]],
  "raise-roof": "flat",
  "cabbage-patch": "fist",
  sprinkler: ["flat", "easy"],
  lawnmower: "fist",
  "shopping-cart": [[1, ["open", "fist"]], [2, "fist"], [3, ["open", "fist"]], [4, "fist"], [5, ["fist", "open"]], [6, "fist"], [7, ["fist", "open"]], [8, "fist"]],
  swim: [[1, "flat"], [5, ["open", "fist"]]],
  twist: "fist",
  floss: "fist",
  "body-roll": "easy",
  "kick-ball-change": [[1, "fist"], [5, "open"], [8, "flat"]],
  "running-man": "fist",
  "t-step": "flat",
  "handkerchief-flower": "point",
  // six songs' own, and the arms-only dance (coach/hits.ts)
  "waka-eh": [[1, "flat"], [5, "open"], [7, "flat"]],
  "waka-hips": "easy",
  "waka-stomp": "easy",
  "gm-arrogant": "easy",
  "gm-snap": "hold",
  "gm-turn": "hold",
  "dyn-fire": [[1, "fist"], [2, ["open", "fist"]], [3, "fist"], [4, ["fist", "open"]], [5, ["flat", "easy"]], [7, ["easy", "flat"]]],
  "dyn-head": [[1, "easy"], [3, "fist"], [5, "open"]],
  "lev-moon": [[1, "flat"], [5, ["point", "hold"]], [7, ["open", "hold"]], [8, ["point", "hold"]]],
  "lev-need": [[1, ["easy", "hold"]], [5, ["point", "hold"]]],
  "lev-float": "open",
  "lev-fly": [[1, "flat"], [3, "easy"], [5, "flat"], [7, "easy"]],
  "uf-hot": [[1, "open"], [7, "flat"]],
  "uf-watch": [[1, "easy"], [5, "open"], [7, ["vee", "hold"]]],
  "uf-snap": [[1, "easy"], [2, "hold"], [3, "easy"], [4, "hold"], [5, "easy"], [6, "hold"], [7, "easy"], [8, "hold"]],
  "cs-tube": "easy",
  "hand-jive-1": "flat",
  "hand-jive-2": [[1, "fist"], [5, ["thumb", "hold"]], [7, ["hold", "thumb"]]],
  "disco-roll": [[1, "fist"], [5, ["point", "hold"]]],
  "march-clap": "flat",
  "cross-step": "fist",
  "yangge-twist": "fist",
  "heel-tap": "flat",
  // 江南Style (coach/dances/gangnam.ts)
  "horse-ride": "fist",
  "horse-lasso": ["fist", "flat"],
  "sexy-lady": "hold",
  "disco-point": [[1, "point"], [5, "open"]],
  "gangnam-bounce": [[1, "fist"], [7, "open"]],
  "hey-point": [[1, "fist"], [4, ["point", "hold"]], [5, "fist"], [8, ["hold", "point"]]],
  "gangnam-pose": "point",
  "gs-lounge": "easy",
  "gs-strut": "easy",
  "gs-elbows": [[1, "flat"], [2, "open"], [3, "easy"], [5, "flat"], [6, "open"], [7, "easy"]],
  "gs-lean": "flat",
  "gs-bus": "fist",
  "gs-boom": [[1, "fist"], [3, "open"], [5, "easy"]],
  "gs-ready": "fist",
  "gs-low": "flat",
  "gs-hair": "flat",
  "gs-shuffle": "fist",
  "gs-pull": [[1, "open"], [2, "fist"], [3, "open"], [4, "fist"]],
  "gs-elevator": "flat",
  "gs-drive": [[1, "fist"], [5, ["open", "fist"]]],
  "gs-subway": "fist",
  "gs-wave": "open",
  "gs-clap": [[1, "flat"], [3, ["hold", "point"]], [5, "flat"], [7, ["point", "hold"]]],
  "gs-rap": [[1, ["point", "hold"]], [3, ["hold", "point"]], [5, "open"], [7, "easy"]],
  "macarena-arms": [[1, "flat"], [5, ["easy", "flat"]], [6, "easy"]],
  "macarena-hips": [[1, "easy"], [8, "flat"]],
  "gee-shiver": "easy",
  "ny-circle": [[1, "open"], [7, "easy"]],
  "aini-heart": "heart",
  "zx-travel-clap": "flat",
  // APT. (coach/dances/apt.ts)
  "apt-stack": "fist",
  "apt-uh": "fist",
  "apt-kiss": [[1, ["easy", "hold"]], [2, ["open", "hold"]], [3, ["hold", "easy"]], [4, ["hold", "open"]], [5, ["easy", "hold"]], [6, ["open", "hold"]], [7, ["hold", "easy"]], [8, ["hold", "open"]]],
  "apt-phone": [[1, ["thumb", "hold"]], [5, "flat"], [7, "open"]],
  "apt-hearts": [[1, "heart"], [7, "point"]],
  "apt-beckon": [[1, ["open", "hold"]], [3, ["hold", "open"]], [5, "easy"]],
  "apt-drum": "fist",
  "apt-hair": "easy",
  "apt-crazy": "open",
  "apt-meet": [[1, ["point", "hold"]], [5, "flat"], [7, "open"], [8, "fist"]],
  "apt-monkey": [[1, "fist"], [5, "easy"], [7, "open"]],
  "apt-claps": "flat",
  "apt-glasses": [[1, "vee"], [7, "open"]],
  "apt-bruno": [[1, ["open", "fist"]], [5, ["point", "fist"]]],
  "apt-club": [[1, ["fist", "hold"]], [3, "fist"], [5, "flat"]],
  "apt-cheers": [[1, ["fist", "hold"]], [3, ["hold", "fist"]], [5, ["fist", "hold"]]],
  "apt-bow": [[1, "fist"], [4, ["fist", "open"]], [5, "fist"]],
  "apt-holdon": "fist",
  "apt-headbang": [[1, ["fist", "open"]], [5, ["open", "fist"]], [6, ["fist", "open"]], [7, ["open", "fist"]], [8, ["fist", "open"]]],
  "apt-guitar": "fist",
  "apt-shimmy": "open",
  "apt-swim": "open",
  "apt-twist": "fist",
  "apt-pump": "fist",
  "apt-finale": [[1, ["fist", "open"]], [5, "fist"], [6, ["point", "hold"]]],
  "kms-bow": ["fist", "open"],
  // 科目三: loose, the hands flat where they wipe and cross, spread where they flower
  "kms-guai": "easy",
  "kms-swing": [[1, "easy"], [5, "fist"]],
  "kms-roll-throw": [[1, ["open", "fist"]], [5, "easy"]],
  "kms-cross": [[1, "flat"], [3, "open"], [4, "flat"], [5, "open"]],
  "kms-open-guai": "flat",
  "kms-xiao": [[1, "flat"], [5, "open"]],
  // 花鼓灯
  "hg-cart": "easy",
  "hg-flash": [[1, ["open", "flat"]], [5, ["flat", "open"]]],
  "hg-kick": [[1, "flat"], [5, "open"], [8, "easy"]],
  "hg-kick-l": [[1, "flat"], [5, "open"], [8, "easy"]],
  "hg-tiger": "fist",
  // the school exercises: hands flat, fists where they're made, spread where they shimmer
  ...bothWays({
    "gb-ready-1": [[1, "flat"], [5, "open"]],
    "gb-ready-2": [[1, "flat"], [5, "open"]],
    "gb-ready-3": "flat",
    "gb-ready-4": [[1, "flat"], [5, "hold"], [8, "flat"]],
    "gb-stretch-1": "flat",
    "gb-stretch-2": "flat",
    "gb-chest-1": [[1, "fist"], [2, "fist"], [5, "flat"]],
    "gb-chest-2": [[1, "fist"], [5, "flat"]],
    "gb-kick-1": "flat",
    "gb-kick-2": [[1, "hold"], [4, "flat"]],
    "gb-side-1": [[1, "flat"], [5, "hold"], [7, "flat"]],
    "gb-side-2": [[1, "flat"], [5, ["flat", "hold"]], [7, "flat"]],
    "gb-twist-1": [[1, "flat"], [3, ["flat", "hold"]], [5, ["hold", "flat"]], [7, "flat"]],
    "gb-twist-2": [[1, "flat"], [5, ["hold", "flat"]], [7, "flat"]],
    "gb-bend-1": "flat",
    "gb-bend-2": "flat",
    "gb-jump-1": [[1, "flat"], [5, "open"], [8, "flat"]],
    "gb-jump-2": "flat",
    "gb-calm-1": "flat",
    "gb-calm-2": [[1, "hold"], [4, "flat"]],
    // 舞动青春
    "wd-ready-1": "flat",
    "wd-ready-2": "flat",
    "wd-stretch-1": "flat",
    "wd-stretch-2": "flat",
    "wd-chest-1": [[1, "flat"], [7, "fist"]],
    "wd-chest-2": [[1, "fist"], [7, "flat"]],
    "wd-kick-1": [[1, "fist"], [5, "flat"], [7, "fist"], [8, "flat"]],
    "wd-kick-2": "flat",
    "wd-side-1": [[1, "flat"], [7, ["hold", "flat"]]],
    "wd-side-2": "flat",
    "wd-twist-1": [[1, "hold"], [3, "flat"]],
    "wd-twist-2": "flat",
    "wd-bend-1": [[1, "flat"], [5, "hold"], [6, ["hold", "flat"]]],
    "wd-bend-2": "flat",
    "wd-jump-1": [[1, "fist"], [2, "flat"], [5, "fist"], [7, "flat"]],
    "wd-jump-2": [[1, "fist"], [3, "flat"]],
    "wd-calm-1": "flat",
    "wd-calm-2": "flat",
    "wd-calm-3": "flat",
    "wd-calm-4": "flat",
    // 放飞理想
    "ff-ready-1": "flat",
    "ff-ready-2": "flat",
    "ff-stretch-1": [[1, "flat"], [5, "fist"], [7, "flat"]],
    "ff-stretch-2": "flat",
    "ff-chest-1": "flat",
    "ff-chest-2": [[1, "fist"], [7, "flat"]],
    "ff-kick-1": [[1, "fist"], [4, "flat"], [5, "fist"], [8, "flat"]],
    "ff-kick-2": [[1, ["hold", "flat"]], [3, "flat"]],
    "ff-side-1": "flat",
    "ff-side-2": [[1, ["flat", "hold"]], [5, ["fist", "open"]], [7, "flat"]],
    "ff-twist-1": [[1, ["fist", "flat"]], [3, "flat"]],
    "ff-twist-2": "flat",
    "ff-bend-1": [[1, "flat"], [5, "open"], [7, "fist"]],
    "ff-bend-2": "flat",
    "ff-jump-1": [[1, "fist"], [5, "flat"], [6, "fist"], [7, "flat"], [8, "fist"]],
    "ff-jump-2": [[1, "flat"], [5, "hold"], [8, "flat"]],
    "ff-calm-1": "flat",
    "ff-calm-2": [[1, "flat"], [5, "hold"]],
    "ff-calm-3": "flat",
    "ff-calm-4": "flat",
  }),
  "zx-swing": "fist",
  "zx-oath": "fist",
  "zx-reach-pull": [[1, "open"], [3, "fist"], [5, "open"], [7, "fist"]],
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
  "wm-watch": [[1, ["vee", "hold"]], [3, ["point", "hold"]], [5, "fist"]],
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
  // (the lesson: watch me; only the feet, only the hands; clapping everybody in)
  if (d.kind === "ready") return d.part === "look" ? [p < 1.8 ? "vee" : "point", "hold"] : d.part === "feet" ? ["hold", "hold"] : d.part === "hands" ? ["open", "open"] : ["flat", "flat"];
  if (d.kind === "move" && d.only === "feet") return ["hold", "hold"];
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
