// What the one-phone game can do that a room can't: it's this page's own (src/local/demo.tsx), so it can be put
// away for another and taken up again. Nothing here in a room's page.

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
}

let alone: Alone | null = null;
export const setAlone = (a: Alone) => void (alone = a);
export const getAlone = () => alone;
