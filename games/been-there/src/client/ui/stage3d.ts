// What the board's 3D layer (ui/World3D.tsx, world3d/main.ts) reads each frame from the 2D board it
// stands on: the camera last put over the board (ui/Ride.tsx viewBoard) and, on a ride, where the
// ridden token is. Written by the board, read by the layer (and the room's look, the other way);
// nothing here draws.
import type { Cam } from "./Ride";

export interface RideNow {
  seat: number;
  /** Where the ridden token is (board units, the table unturned). */
  x: number;
  y: number;
}

/** The dice of the throw a ride is playing (world3d/dice.ts throws real ones). */
export interface DiceNow {
  /** The throw (the ride's key): another key is another throw. */
  key: number;
  values: number[];
  /** Ms since they left the hand. */
  t: number;
  seat: number;
  /** Doubles: ms since the two knocked together; null: not (yet). */
  knock: number | null;
}

/** A throw no ride on this screen plays (ui/Board.tsx useToss): another team's on a phone, or one that
 * moved no token (the third doubles, a car permit's). The 3D layer throws real dice for it and pops
 * its sum over them. */
export interface TossNow {
  /** The throw's feed id. */
  key: number;
  values: number[];
  /** Server time they left the hand. */
  at: number;
  seat: number;
  /** What it makes: "7", or "7 → 0". */
  sum: string;
  doubles: boolean;
}

export const stage: {
  /** The camera over the board, the board's width it was worked out for, and the element it moved. */
  cam: { c: Cam; size: number; el: Element } | null;
  ride: RideNow | null;
  /** The room the 3D board sits in, as it looks now (world3d/room.ts): its far wall and the window's
   * glow on it, and whether the room is drawn beyond the table (`walls`: not the big screen's).
   * Written by the layer; a ride paints its sky with them, and doesn't fade the board's far side into
   * a sky where there are walls (ui/Ride.tsx). Null: no room. */
  room: { wall: string; glow: string; walls: boolean } | null;
  /** The throw the ride in play began with, while it plays. Written by the ride, read by the layer. */
  dice: DiceNow | null;
  /** Where the 3D layer has thrown that throw's dice (the middle of them, board units). Written by the
   * layer, read by the ride, whose sum pops over them. Null: no real dice (the drawn ones show). */
  diceAt: { key: number; x: number; y: number } | null;
  /** How far round the table the camera has gone (degrees), on a game's opening shot (ui/Board.tsx):
   * the room turns with the board then, where a table turned by two fingers turns in a room that
   * stays put. Written by the board, read by the layer. */
  orbit: number;
  /** The throw to show that no ride plays, while it's fresh. Written by the board, read by the layer. */
  toss: TossNow | null;
  /** This phone has thrown and the server hasn't answered yet: its team's dice are in the hand
   * (ui/throwing.ts). Written by the board, read by the layer. */
  hand: { seat: number } | null;
} = { cam: null, ride: null, room: null, dice: null, diceAt: null, orbit: 0, toss: null, hand: null };

/** Whether throws are thrown with real dice on this screen now (the 3D layer is drawing its room):
 * the drawn pairs then stay away (ui/Moments.tsx). Read as a throw comes in, not watched. */
export const realDice = (): boolean => stage.room !== null;
