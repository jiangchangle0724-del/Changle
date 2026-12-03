// What the board's 3D layer (ui/World3D.tsx, world3d/main.ts) reads each frame from the 2D board it
// stands on: the camera last put over the board (ui/Ride.tsx viewBoard) and, on a ride, where the
// ridden token is. Written by the board, read by the layer; nothing here draws.
import type { Cam } from "./Ride";

export interface RideNow {
  seat: number;
  /** Where the ridden token is (board units, the table unturned). */
  x: number;
  y: number;
}

export const stage: {
  /** The camera over the board, the board's width it was worked out for, and the element it moved. */
  cam: { c: Cam; size: number; el: Element } | null;
  ride: RideNow | null;
} = { cam: null, ride: null };
