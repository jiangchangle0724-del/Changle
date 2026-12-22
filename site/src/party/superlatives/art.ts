/**
 * 最佳称号's awards night in pictures (docs/ART.md, drawn by scripts/art/awards.py): the little theatre, the
 * lightbox the title hangs on, the gold envelope, everyone with the trophy. Phones keep a picture for a year
 * (public/_headers): one drawn again goes in a new folder, named here.
 */
import { warm } from "../../games/rogueArt";

export { seatArt, warm, type Mood } from "../../games/rogueArt";

export const AWARDS = "/art/v1/awards";
/** The theatre, the sign, the envelope's pieces, the podium… by name. */
export const piece = (name: string) => `${AWARDS}/${name}.webp`;
/** Someone with the trophy, in their colour: the body, and the arm that holds it (it waves behind the body). */
export const winArt = (color: number) => piece(`who/${color}-win`);
export const armArt = (color: number) => piece(`who/${color}-arm`);
/** The same person seen from behind, arms up: the house. */
export const backArt = (color: number) => piece(`who/${color}-back`);

/** Ask for a night's pictures before they are needed, so nothing turns up blank on the beat. */
export function warmNight(colors: readonly number[]) {
  for (const n of ["env-back", "env-front", "flap-out", "flap-in", "seal", "podium", "halo-0", "halo-1", "drape", "tomato", "splat", "slipper"]) warm(piece(n));
  for (const c of colors) [winArt(c), armArt(c), backArt(c)].forEach(warm);
}
