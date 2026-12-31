// What the one-phone game can do that a room can't: it's this page's own (src/local/demo.tsx), so it can be put
// away for another and taken up again, or go on in a room of friends. Nothing here in a room's page.
import type { Carry } from "../room/protocol";

/** A game left unfinished on this phone, as the start page shows it. */
export interface Kept {
  /** This phone's traveler in it, and how far along it is. */
  color: number;
  worth: number;
  /** What it takes to win, or, in a game by the clock, null and the time left (ms). */
  goal: number | null;
  left: number | null;
}

export interface Alone {
  kept(): Kept | null;
  /** On with the game that was kept. */
  resume(): void;
  /** To the start page, the game being played kept. */
  anew(): void;
  /** The game being played, for a room to go on with (null: none is). Here it stands still from now on… */
  carry(): Carry | null;
  /** …until it goes on here after all: no room took it. */
  stay(): void;
  /** …or for good: it's in the room now, and here there's the start page again, as it was set for that game: next
   * time this page is opened, or come back to, or when what this returns is called (it couldn't leave). */
  moved(): () => void;
}

let alone: Alone | null = null;
export const setAlone = (a: Alone) => void (alone = a);
export const getAlone = () => alone;
