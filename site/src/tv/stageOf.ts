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
 * `--out-x`, `--out-y`: how far the screen goes on past the stage's edges, each side, in the stage's own pixels (0 where
 * the stage fills it), and `--screen-w` how wide it is in them. What is to cover the whole screen takes them (tv.css,
 * `.fills`): `inset: 0` covers the stage alone, and on an iPad that left the room showing above and below (Steve,
 * 2026-12-25). On a screen held upright the stage stands between the buttons, and nothing goes past it.
 */
export function stageOf(w: number, h: number, grow: boolean): CSSProperties {
  const k = Math.min(w / 1600, h / 900);
  const whole = grow && w > h;
  const press = Math.min(2, Math.max(1, TAP / (BUTTON * k)));
  const width = whole ? Math.min(WIDE, Math.round(w / k)) : 1600;
  const height = whole ? Math.min(TALL, Math.round(h / k)) : 900;
  const out = (all: number, stage: number) => `${w > h ? Math.max(0, Math.ceil((all / k - stage) / 2)) : 0}px`;
  return { ["--press" as string]: press.toFixed(3), ["--out-x" as string]: out(w, width), ["--out-y" as string]: out(h, height), ["--screen-w" as string]: `${w > h ? Math.max(width, Math.ceil(w / k)) : width}px`, width, height, transform: `translate(-50%, -50%) scale(${k})` };
}
