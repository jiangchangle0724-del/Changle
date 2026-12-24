import type { GameId } from "../../games/registry";
import { warm } from "../../ui/props";

/** The stage pictures (public/art/v1/prop) in a game's first scene. A game that needs more than those says so itself: `ahead` on its screen (screens.ts) or its TV view (tv/views.tsx). */
const FIRST_SCENE: Partial<Record<GameId, string[]>> = {
  truth: ["table"],
  dice: ["glass", "beer", "foam"],
  prompts: ["hand-5"],
  straightface: ["dict-cover", "dict-foil", "dict-page"],
};

/** Asked for while everyone is still looking at the game's dish, so that its curtain never goes up on an empty stage. */
export const warmScene = (id: GameId) => warm(FIRST_SCENE[id] ?? []);
