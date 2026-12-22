/** Who a tap on the mascot is on (nobody's id at a table). */
export const MASCOT = "~mascot";

/** Which picture the game wants of the stage. */
export type ShotName = "photo" | "ready" | "count" | "lean" | "pass" | "fail" | "fall" | "bar" | "table" | "top";

/**
 * Where the horizon is in each picture: how far down the free part of the screen (0 its top, 1 its
 * foot). The camera is set by it (world.ts, director.ts) and the giant word is made to fit over it
 * (Stage.tsx), so both read it here: this file doesn't bring three.js with it.
 */
export const SKY: Record<ShotName, number> = { photo: 0.27, ready: 0.3, count: 0.37, lean: 0.27, pass: 0.31, fail: 0.31, fall: 0.31, bar: 0.3, table: 0.27, top: 0.36 };
