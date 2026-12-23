import type { CSSProperties } from "react";

/** The furthest a stage grows: the room behind it ends there (Room.tsx). */
const WIDE = 2160;
const TALL = 1220;
/** The screen's own buttons on the stage (tv.css, .tv-ctl), and the least a finger needs of the screen itself. */
const BUTTON = 56;
const TAP = 44;

/**
 * The stage in a box this size: drawn 1600 across and 900 down, and scaled. A game's stage (`grow`) is wider or
 * taller than that where the screen is, so it reaches every edge: a MacBook is 16:10, an iPad 4:3, a phone held
 * sideways twice as wide as it is tall. What a view holds to an edge goes there with it. The lobby stays as it
 * was drawn (its table stands in a picture of the room), and so does a screen held upright.
 * `--press`: how much bigger than drawn the screen's buttons have to be for a finger, on a phone or a small tablet.
 */
export function stageOf(w: number, h: number, grow: boolean): CSSProperties {
  const k = Math.min(w / 1600, h / 900);
  const whole = grow && w > h;
  const press = Math.min(2, Math.max(1, TAP / (BUTTON * k)));
  return { ["--press" as string]: press.toFixed(3), width: whole ? Math.min(WIDE, Math.round(w / k)) : 1600, height: whole ? Math.min(TALL, Math.round(h / k)) : 900, transform: `translate(-50%, -50%) scale(${k})` };
}
