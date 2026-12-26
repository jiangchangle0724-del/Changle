import { useEffect } from "react";
import type { GameId } from "../games/registry";
import { holdBackground, startBackground, stopBackground } from "../lib/music";

/** Games with music of their own, on the phones and here, or with a stage of their own: no background music under them. */
const OWN_MUSIC = new Set<GameId | null>(["limbo", "tune", "drama", "freeze", "dj", "punchline", "trip", "hide", "dance", "hangon"]);

/**
 * The music around a table, on the screen it is listened to from: the same on a TV (TvApp) and on a phone mirrored to one
 * (Watch), which had none of its own until 2026-12-25. The same song on the same beat as on the phones (lib/station.ts),
 * a season's own songs in their season; a game with a soundtrack of its own holds it while it is up.
 * `on`: the game that is up. `audio`: this screen may sound, and is the one to.
 */
export function useRoomMusic(audio: boolean, on: GameId | null) {
  useEffect(() => {
    if (!audio) return;
    startBackground("tv");
    return () => stopBackground("tv");
  }, [audio]);
  const own = OWN_MUSIC.has(on);
  useEffect(() => (own ? holdBackground() : undefined), [own]);
}
