import { createContext, useContext } from "react";
import type { GameId } from "./registry";

/**
 * What the page around a one-phone game gives the game's shell (App.tsx): the game's own light,
 * starting the same game over from nothing (再来一局 in the tally that ‹ opens), and going straight on
 * to another one with the same people (下一道, NextUp.tsx). Null outside a game page, in the component
 * previews.
 */
export type GameRunValue = { gel: string; restart: () => void; next: (id: GameId) => void };

export const GameRun = createContext<GameRunValue | null>(null);

export const useGameRun = () => useContext(GameRun);
