import type { ComponentType } from "react";
import type { GameId, GameView } from "../../shared/protocol";
import { warmScene } from "./ahead";

/**
 * What a game's phone screen is given: the game as this seat sees it, and the way out. `ahead`, on the
 * component, fetches whatever its first scene needs besides its own files and the pictures in ahead.ts (a 3D
 * stage, say): it runs while everyone is still looking at the game's dish.
 */
export type NetScreen<K extends GameId = GameId> = ComponentType<{ v: Extract<GameView, { id: K }>; onLeave: () => void }> & { ahead?: () => void };

/**
 * Every game's screen at an online table, each in a file of its own. Someone who scans a table's code
 * downloads the table, not twenty-three games: until 2026-12-22 it was all of them, 1.35 MB, before
 * anything showed. The game at the front of the table is fetched while everyone looks at it
 * (table/useTurning.ts), so it is there when the host starts it.
 */
const FILES: { [K in GameId]: () => Promise<NetScreen<K>> } = {
  truth: () => import("./NetTruth").then((m) => m.NetTruth),
  rogue: () => import("./NetRogue").then((m) => m.NetRogue),
  undercover: () => import("./NetUndercover").then((m) => m.NetUndercover),
  passphrase: () => import("./NetPassphrase").then((m) => m.NetPassphrase),
  spill: () => import("./NetSpill").then((m) => m.NetSpill),
  shot: () => import("./NetShot").then((m) => m.NetShot),
  saynext: () => import("./NetSayNext").then((m) => m.NetSayNext),
  topoff: () => import("./NetTopOff").then((m) => m.NetTopOff),
  crack: () => import("./NetCrack").then((m) => m.NetCrack),
  strike: () => import("./NetStrike").then((m) => m.NetStrike),
  draw: () => import("./NetDraw").then((m) => m.NetDraw),
  king: () => import("./NetKing").then((m) => m.NetKing),
  prompts: () => import("./NetPrompts").then((m) => m.NetPrompts),
  dice: () => import("./NetDice").then((m) => m.NetDice),
  wheel: () => import("./NetWheel").then((m) => m.NetWheel),
  superlatives: () => import("../../party/superlatives/NetSuper").then((m) => m.NetSuper),
  drama: () => import("../../party/drama/NetDrama").then((m) => m.NetDrama),
  punchline: () => import("../../party/punchline/NetPunch").then((m) => m.NetPunch),
  postit: () => import("../../party/postit/NetPostit").then((m) => m.NetPostit),
  freeze: () => import("../../party/freeze/NetFreeze").then((m) => m.NetFreeze),
  limbo: () => import("../../party/limbo/NetLimbo").then((m) => m.NetLimbo),
  tune: () => import("../../party/tune/NetTune").then((m) => m.NetTune),
  euchre: () => import("../../party/euchre/NetEuchre").then((m) => m.NetEuchre),
  trip: () => import("../../party/trip/NetTrip").then((m) => m.NetTrip),
  hide: () => import("../../party/hide/NetHide").then((m) => m.NetHide),
  dance: () => import("../../party/dance/NetDance").then((m) => m.NetDance),
  hangon: () => import("../../party/hangon/NetHangOn").then((m) => m.NetHangOn),
  dj: () => import("../../party/dj/NetDj").then((m) => m.NetDj),
  lastcard: () => import("../../party/lastcard/NetLastCard").then((m) => m.default),
  straightface: () => import("../../party/straightface/NetStraightFace").then((m) => m.default),
};

const here = new Map<GameId, NetScreen>();
const coming = new Map<GameId, Promise<NetScreen>>();

/** A game's screen if its file is in (so it goes up in the same frame, and misses none of the game's first moments). */
export const screenOf = (id: GameId) => here.get(id);

export function loadScreen(id: GameId): Promise<NetScreen> {
  const under = coming.get(id);
  if (under) return under;
  const file = (FILES[id]() as Promise<NetScreen>).then(
    (screen) => {
      here.set(id, screen);
      warmScene(id);
      screen.ahead?.();
      return screen;
    },
    (error: unknown) => {
      // (the next one to ask tries again)
      coming.delete(id);
      throw error;
    },
  );
  coming.set(id, file);
  return file;
}
