/** What each part of the toy is painted in. */
import { TOY_COLORS, TOY_FRAMES, TOY_HAIR, TOY_SKINS, type Toy } from "../../shared/toy";
import type { Slot } from "./load";

export type Kind = "hair" | "wear" | "tops" | "specs" | "beards";
/** a hat's own colours, when none was picked */
const OWN: Record<string, { main: string; trim: string }> = {
  santa: { main: "#e5383b", trim: "#ffffff" },
  chefhat: { main: "#ffffff", trim: "#ffffff" },
  crown: { main: "#ffc24a", trim: "#ff4d6d" },
  cat: { main: "#2f2838", trim: "#ff9cc5" },
  bunny: { main: "#fbf6ee", trim: "#ff9cc5" },
  duck: { main: "#ffd21f", trim: "#ff8c42" },
  sprout: { main: "#4fcf6b", trim: "#4fcf6b" },
  halo: { main: "#ffe27a", trim: "#ffe27a" },
};
const WHITE = "#fbf6ee";

/** The colour a slot is painted in, for this toy. */
export function colorOf(toy: Toy, kind: Kind | "props", slot: Slot): string {
  if (slot === "head" || slot === "hands" || slot === "skin") return TOY_SKINS[toy.skin];
  if (slot === "hair") return TOY_HAIR[toy.hairColor];
  if (kind === "specs") return slot === "lens" ? (toy.specs === "hearts" ? "#ff3b7a" : toy.specs === "star" ? "#8a5bd6" : "#1c1530") : slot === "main" && toy.specs === "mask" && toy.frame === 0 ? "#8fd3ff" : slot === "white" ? WHITE : TOY_FRAMES[toy.frame];
  const c = kind === "tops" ? (toy.topColor < 0 ? (OWN[toy.top] ?? TOY_COLORS[0]) : TOY_COLORS[toy.topColor]) : TOY_COLORS[toy.color];
  switch (slot) {
    case "main":
      return kind === "wear" && toy.wear === "overalls" && toy.color === 1 ? "#4b7bd6" : c.main;
    case "trim":
      return c.trim;
    case "pants":
      return "pants" in c ? c.pants : "#33305a";
    case "shoe":
      return "shoe" in c ? c.shoe : c.trim;
    case "dark":
      return "#2a2338";
    case "metal":
      return kind === "tops" && toy.top === "crown" && toy.topColor >= 0 ? c.main : "#ffc24a";
    case "leaf":
      return "#4fbf6b";
    case "glow":
      return kind === "tops" && toy.topColor >= 0 ? c.main : "#ffe27a";
    case "glass":
      return "#ffb62a";
    case "tea":
      return "#c98a5b";
    case "blade":
      return "#e8f1ff";
    default:
      return WHITE;
  }
}
/** what it's made of (look.ts) */
export const surface = (slot: Slot) => (slot === "head" || slot === "hands" || slot === "skin" ? "skin" : slot === "hair" ? "hair" : slot === "metal" ? "metal" : slot === "shoe" ? "shoe" : slot === "lens" ? "lens" : slot === "glow" ? "glow" : slot === "glass" ? "glass" : slot === "tea" ? "tea" : slot === "blade" ? "blade" : "vinyl");

/** hats that hold the hair down */
export const HOLDS = new Set<string>(["cap", "bucket", "beanie", "santa", "chefhat", "cowboy", "tophat"]);
