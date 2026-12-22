import { ART } from "../lib/art";

/**
 * What stands on a game's own stage (public/art/v1/prop, drawn by scripts/art/props.py): each picture is
 * square, and its middle is the point the thing turns about.
 */
export const prop = (name: string) => `${ART}/prop/${name}.webp`;

const held = new Map<string, HTMLImageElement>();
/** Ask for pictures now, so that the first throw or lift doesn't wait for one. (Held on to: Safari forgets a picture that nothing holds.) */
export function warm(names: string[]) {
  for (const n of names) {
    if (held.has(n)) continue;
    const img = new Image();
    img.src = prop(n);
    held.set(n, img);
  }
}

/** The round table from above: its gold lip is this much of the picture's side. */
export const TABLE_LIP = 0.96;
/** The bottle from above: from its foot to its cap is this much of the picture's side. */
export const BOTTLE_LONG = 0.8;
