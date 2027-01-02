// What the board's 3D layer (ui/World3D.tsx, world3d/main.ts) reads each frame from the 2D board it
// stands on: the camera last put over the board (ui/Ride.tsx viewBoard) and, on a ride, where the
// ridden token is. Written by the board, read by the layer (and the room's look, the other way);
// nothing here draws.
import type { RainIn } from "../world3d/fall";
import type { Claim } from "./claim";
import type { Drop } from "./falling";
import type { Walk } from "../stride";
import type { Shell } from "../world3d/year";
import type { Free } from "./frame";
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
  /** A computer's throw goes by quicker: how many times (1: as ever). */
  rate?: number;
}

/** A card being drawn, for the 3D layer to draw off the real deck on its table (world3d/cards.ts):
 * this phone's team's own (ui/Moments.tsx CardFace), another team's (ui/Board.tsx useOthersDraw), or
 * on the big screen anyone's (ui/Moments.tsx useTableCard). */
export interface DrawNow {
  /** The card's feed id. */
  key: number;
  deck: "journey" | "postcard";
  /** When it began (this page's clock, performance.now()). */
  at: number;
  /** The deck's name, the card's title and what it says, in the page's language. */
  label: string;
  title: string;
  text: string;
  /** This phone's own: it comes down to the play window, where the page's card is. */
  mine: boolean;
  /** Whose card it is: the team's letter, name and colour (written on the card's strip). */
  who?: { letter: string; name: string; color: string };
  /** The big screen's (ui/Moments.tsx useTableCard): held up bigger and longer, for the room to read; `back`,
   * once set, is when it started back for its pile (ms since `at`: the next throw came). */
  far?: boolean;
  back?: number;
}

/** A payment the page plays (ui/Moments.tsx): who pays whom (seats; -1 is the bank), how much, and
 * when its moment starts (the performance clock, ms). */
export interface PayNow {
  id: number;
  from: number;
  to: number;
  amount: number;
  at: number;
}

/** The latest landing, for the 3D layer to stamp (world3d/stamp.ts): a move this screen plays
 * (ui/Ride.tsx), or another team's on a phone (ui/Board.tsx OtherStamp). */
export interface StampNow {
  /** The landing (the move's throw). */
  key: number;
  /** Where the token lands (board units, the table unturned). */
  x: number;
  y: number;
  /** When it does (the performance clock, ms). */
  land: number;
  /** What's printed, painted (ui/stampPaint.ts), and the ink's colour. */
  art: HTMLCanvasElement;
  color: string;
  /** Only the ink, no stamp coming down: motion's reduced, or the move was cut short. */
  quiet?: boolean;
}

/** A New Year on the board (client/midnight.ts): the midnight, on the server's clock (`at`), the cities
 * having it, their fireworks and how long those go on (ms). */
export interface YearNow {
  at: number;
  cities: string[];
  shells: Shell[];
  show: number;
}

export const stage: {
  /** Only while this board's own print is showing. A ride turns the camera past the
   * table's drawn angle, standing up only the labels in its near window. */
  print?: {
    svg: SVGSVGElement;
    drawn: number;
    near?: { at: number; span: number };
    presses: { at: number; last: boolean; start: number }[];
  };
  /** The camera over the board, the board's width it was worked out for, and the element it moved. */
  cam: { c: Cam; size: number; el: Element } | null;
  ride: RideNow | null;
  /** Where each team's token stood on its space before it was last sent on, and how big (`k`: of one alone on its
   * space), by seat (board units). */
  stood: Map<number, { x: number; y: number; k: number }>;
  /** Walks the board is playing, by seat. A ride takes precedence, a flight follows the token. */
  walks: Map<number, Walk>;
  /** The room the 3D board sits in, as it looks now (world3d/room.ts): its far wall and the window's
   * glow on it, and whether the room is drawn beyond the table (`walls`: it is, on a phone and on the
   * big screen alike).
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
  /** The card being drawn now. Written by the page, read by the layer. */
  draw: DrawNow | null;
  /** The latest landing's stamp. Written by the board, read by the layer. */
  stamp: StampNow | null;
  /** The part of the board's box nothing of the page is over (px: ui/floats.ts): a card is held up in the
   * middle of it. Written by the board, read by the layer. */
  free?: Free;
  /** The payments the page has lately played or is about to (the last few seconds' worth): the layer
   * plays each on the board at the same moment, as coins from traveler to traveler (world3d/coins.ts).
   * Written by the page, read by the layer. */
  pays: PayNow[];
  /** Where each city's landmark comes up on the islands in the middle, by city (board units, the table
   * unturned). Written by the layer once they're there, read by the map (ui/Board.tsx boughtHere). */
  plates?: Record<string, [number, number]>;
  /** The midnight on the screens, from its countdown on. Written by the page (ui/Midnight.tsx), read by the layer. */
  year?: YearNow | null;
  /** The baggage claim (ui/claim.ts): whose cases they are, what the sign says, and the case under this phone's
   * finger (-1: none). Written by the page (ui/Bags.tsx), read by the layer. */
  claim?: { c: Claim; color: string; letter: string; label: string; press: number; still: boolean } | null;
  /** Where its cases show (world3d/main.ts `onCases`: x, y, px to a board unit, each), while the layer draws them. */
  cases?: Float32Array | null;
  /** The drop on the screen (ui/falling.ts) and what has been caught of it. Written by the page (ui/Drop.tsx), read by the
   * layer, which says when it last drew it (performance.now()): without that the page draws it in pictures. */
  rain?: { d: Drop; bursts: RainIn["bursts"] } | null;
  rained?: number;
} = { cam: null, ride: null, stood: new Map(), walks: new Map(), room: null, dice: null, diceAt: null, orbit: 0, toss: null, hand: null, draw: null, stamp: null, pays: [] };

/** The page is about to play these payments, at `at` (the performance clock). Old ones are dropped. */
export function notePays(list: Omit<PayNow, "at">[], at: number): void {
  if (!list.length) return;
  const now = performance.now();
  stage.pays = [...stage.pays.filter((p) => now - p.at < 8000), ...list.map((p) => ({ ...p, at }))];
}

/** Whether a drawn card comes off a real deck on this screen now (the 3D layer is drawing a table
 * with things on it: not the big screen's): the page's card then waits for it (ui/Moments.tsx). Read
 * as a card is drawn, not watched. */
export const realCards = (): boolean => !!stage.room?.walls;

/** Whether money crosses the board as coins on this screen now (the 3D layer is up: world3d/coins.ts
 * plays every payment noted in `stage.pays`): the big screen's banknotes, which fly the same way from
 * token to token, then stay away (ui/Moments.tsx). Read as a payment comes in, not watched. */
export const realCoins = (): boolean => stage.room !== null;

/** Whether a landing is stamped with a real stamp on this screen now (world3d/stamp.ts): the drawn one,
 * laid over the board, then stays away. Read as a token lands, not watched. */
export const realStamp = (key: number): boolean => stage.room !== null && stage.stamp?.key === key;

/** Whether throws are thrown with real dice on this screen now (the 3D layer is drawing its room):
 * the drawn pairs then stay away (ui/Moments.tsx). Read as a throw comes in, not watched. */
export const realDice = (): boolean => stage.room !== null;
