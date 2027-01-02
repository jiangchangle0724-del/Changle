// How each pair of dice looks (room/protocol.ts DICE): its colours and what it's made of, for the real ones on the board
// (world3d/dice.ts) and the drawn ones on the page (art/dice.tsx). Ivory is everyone's; the others are earned, a pair for
// each region of the passport filled (client/album.ts), and gold for having owned every city there is.
import type { Text } from "../engine/data";
import type { DiceId } from "../room/protocol";

const t = (zh: string, en: string): Text => ({ zh, en });

export interface DiceLook {
  name: Text;
  /** A face, its edge, its pips; the one and the four (red on Chinese dice). */
  face: string;
  edge: string;
  pip: string;
  red: string;
  /** How rough, and how much of a metal. */
  rough: number;
  metal: number;
  /** What's drawn on a face under the pips: grain, veins, a painted ring, a frame, flecks. */
  mark?: { kind: "grain" | "veins" | "ring" | "frame" | "flecks"; color: string };
}

export const DICE_LOOKS: Record<DiceId, DiceLook> = {
  ivory: { name: t("象牙骰子", "Ivory dice"), face: "#f4ead5", edge: "#c9b994", pip: "#1d2340", red: "#c8102e", rough: 0.32, metal: 0 },
  ebony: { name: t("乌木骰子", "Ebony dice"), face: "#5b3a24", edge: "#2c1a0f", pip: "#f4c453", red: "#ff8a4a", rough: 0.5, metal: 0, mark: { kind: "grain", color: "rgba(24, 12, 5, 0.42)" } },
  carnival: { name: t("狂欢骰子", "Carnival dice"), face: "#ff4b8d", edge: "#c31a62", pip: "#fff6d2", red: "#ffe24a", rough: 0.26, metal: 0, mark: { kind: "flecks", color: "#ffd23f,#4be0d0,#ffffff,#8a5cff" } },
  turquoise: { name: t("绿松石骰子", "Turquoise dice"), face: "#34c9c2", edge: "#138489", pip: "#fff3cf", red: "#ffd65a", rough: 0.3, metal: 0, mark: { kind: "veins", color: "rgba(96, 62, 24, 0.5)" } },
  casino: { name: t("赌城骰子", "Casino dice"), face: "#ee2734", edge: "#97091a", pip: "#ffffff", red: "#ffe58a", rough: 0.1, metal: 0.05 },
  porcelain: { name: t("青花骰子", "Blue-and-white dice"), face: "#fdfeff", edge: "#c9d8f0", pip: "#1d49b4", red: "#1d49b4", rough: 0.1, metal: 0, mark: { kind: "ring", color: "#2e5cc8" } },
  mango: { name: t("芒果骰子", "Mango dice"), face: "#ffa42c", edge: "#f05f22", pip: "#5b2905", red: "#c6230f", rough: 0.28, metal: 0 },
  marble: { name: t("大理石骰子", "Marble dice"), face: "#f6f4f1", edge: "#c6c2bd", pip: "#2a2a33", red: "#96202f", rough: 0.18, metal: 0, mark: { kind: "veins", color: "rgba(112, 116, 128, 0.5)" } },
  onyx: { name: t("黑曜石骰子", "Obsidian dice"), face: "#2a2e3e", edge: "#0a0b12", pip: "#a6e8ff", red: "#ff6d9a", rough: 0.12, metal: 0.3, mark: { kind: "frame", color: "rgba(166, 232, 255, 0.5)" } },
  gold: { name: t("纯金骰子", "Solid gold dice"), face: "#ffcf3f", edge: "#e9960a", pip: "#6d0c19", red: "#b3121f", rough: 0.2, metal: 0.5, mark: { kind: "frame", color: "rgba(150, 86, 4, 0.55)" } },
};
/** The pair each region of the passport gives (engine/data.ts GROUPS). */
export const DICE_OF: Record<number, DiceId> = { 1: "ebony", 2: "carnival", 3: "turquoise", 4: "casino", 5: "porcelain", 6: "mango", 7: "marble", 8: "onyx" };
