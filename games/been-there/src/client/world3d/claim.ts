// The baggage claim (拿错行李, engine/fortune.ts) on the board: when it comes up and goes, and where each of its
// twelve suitcases is at any moment. Plain numbers and sums only: the layer draws the cases by them
// (carousel.ts), and the page lays a button over each by the same ones (ui/Bags.tsx), without pulling the
// layer's own code into its download.
import { BAGS } from "../../engine/fortune";

const TURN = 2 * Math.PI;

export const CLAIM = {
  /** The cases go round this far from the board's middle (board units), on a belt from `inner` to `outer`, its
   * bumper `rim` out; so fast (radians a second: some nine degrees). */
  r: 196,
  inner: 130,
  outer: 262,
  rim: 280,
  spin: 0.15,
  /** A case, lying on its back: as long as it goes along the belt, as deep across it, and as high. */
  long: 82,
  deep: 60,
  high: 27,
  /** The belt's height where the cases lie. */
  top: 25,
  /** The islands are down and the belt is up (ms); then the cases drop onto it, the first at `first`, one every `each`. */
  up: 620,
  first: 420,
  each: 52,
  /** From here on they can be opened. */
  ready: 950,
  /** Three alike: each is over the sign, in a row, in `meet` (ms); at `burst` they're gone in a shower of coins; and the
   * whole of it goes down again once `show` is over, in `down`. */
  meet: 420,
  burst: 1450,
  show: 2300,
  down: 520,
};

/** Which way case `i` is from the board's middle, `t` ms after the claim came up (radians; 0 up the board as the
 * table lies, clockwise). */
export const caseAngle = (i: number, t: number): number => ((i / BAGS) * TURN + (CLAIM.spin * Math.max(0, t)) / 1000) % TURN;

/** Where that is on the board (its units, from the middle; y down the board). */
export const caseAt = (i: number, t: number): [number, number] => {
  const a = caseAngle(i, t);
  return [CLAIM.r * Math.sin(a), -CLAIM.r * Math.cos(a)];
};

/** When case `i` lands on the belt (ms after the claim came up). */
export const lands = (i: number): number => CLAIM.first + ((i * 5) % BAGS) * CLAIM.each;

/** The claim, as the page tells the layer of it each frame (ui/stage3d.ts). */
export interface ClaimIn {
  /** One claim: another key is another. */
  key: string;
  /** Ms since it came up here; and since it began to go, or null. */
  t: number;
  leaving: number | null;
  /** The cases that are open: what's in each, and when it was opened (ms after the claim came up). */
  open: { slot: number; kind: number; at: number }[];
  /** Three alike: which kind, and when. */
  win: { kind: number; at: number } | null;
  /** Whose cases they are: the team's colour and letter, and what the sign says. */
  color: string;
  letter: string;
  label: string;
  /** The case under this phone's finger, or -1. */
  press: number;
  /** With motion reduced the belt stands still and nothing jumps. */
  still?: boolean;
}
