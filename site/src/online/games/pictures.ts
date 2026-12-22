import type { GameId } from "../../shared/protocol";
import { warm } from "../../ui/props";

/** What stands in the middle of a game's first scene, where that is a picture (ui/props.ts). */
export const FIRST_SEEN: Partial<Record<GameId, string[]>> = {
  truth: ["table", "bottle"],
  king: ["cup", "stick"],
  wheel: ["wheel", "hub", "flap"],
  dice: ["glass", "beer", "foam"],
  prompts: ["hand-5"],
};

/** They come with the game's own files, so its curtain never goes up on an empty stage. */
export const fetchPictures = (id: GameId) => warm(FIRST_SEEN[id] ?? []);
