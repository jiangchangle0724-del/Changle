import { useEffect } from "react";
import type { GameId } from "./registry";

/**
 * A one-phone game's own file, asked for while its card is up (home/GameModes.tsx): by the time someone
 * has looked at the three pictures and taps 马上开始, it opens at once. (A table of phones does the same
 * for the game in front of it: online/games/screens.ts.) A game goes in here when its first screen is
 * worth having ready; nobody on a data plan they watch pays for a game they only looked at.
 */
const FILES: Partial<Record<GameId, () => Promise<unknown>>> = {
  tune: () => import("../party/tune/ahead").then((m) => m.ahead()),
  drama: () => import("../party/drama/ahead").then((m) => m.ahead()),
};

function getReady(id: GameId) {
  const load = FILES[id];
  if (!load || (navigator as { connection?: { saveData?: boolean } }).connection?.saveData) return;
  // (it didn't come: the tap asks for it again)
  load().catch(() => {});
}

/** Half a second after the card opens (one closed again at once fetches nothing). */
export function useReady(id: GameId) {
  useEffect(() => {
    const t = window.setTimeout(() => getReady(id), 500);
    return () => window.clearTimeout(t);
  }, [id]);
}
