// What a frame of the 3D layer does, by how much is going on: every frame draws while something
// moves; with only breathing left, about thirty a second are plenty, and the lamp's shadows are drawn
// again once in a few of those. Counted in time where time is what matters: screens run at 30, 60, 90
// and 120 frames a second, and a phone saving its battery holds a page to 30.

/** How many frames of nothing but breathing before the scene counts as at rest. */
export const CALM = 30;

/**
 * At rest a frame is drawn no sooner than this after the last one (ms): every other frame of a screen
 * at 60 a second, every fourth at 120, every frame of a phone held to 30. (It used to be every other
 * frame whatever the rate, which left a phone saving its battery with 15 a second.)
 */
export const REST_GAP = 28;

/** Whether this frame draws. `calm`: frames since anything but breathing moved; `since`: ms since the last drawn one. */
export function drawDue(calm: number, since: number): boolean {
  return calm <= CALM || since >= REST_GAP;
}

// The lamp's shadow map is the scene drawn a second time: 144 of a frame's 285 draw calls with four
// teams (measured, 12-19). While only breathing moves the shadows hardly change.

/** At rest, the shadow map is drawn again once in this many drawn frames. */
export const SHADOW_REST = 4;

/**
 * Whether this drawn frame draws the shadow map again. `calm`: frames since anything but breathing
 * moved; `age`: drawn frames since the map was last drawn.
 */
export function shadowDue(calm: number, age: number): boolean {
  return calm <= CALM || age >= SHADOW_REST - 1;
}
