import { AV_COLORS, seatColor } from "../../account/Avatar";
import { personColor } from "../../lib/people";
import { spread } from "./who";

/** Everyone's colour at an online table: their seat's, the same on every phone and in the lobby. */
export const colorsOf = (seats: readonly { id: string; uid?: string; ac?: number; c?: number }[]) => spread(seats, (s) => AV_COLORS[seatColor(s)]);
/** Which of the site's little bodies has this colour (games/rogueArt.ts draws them by number: on the penalty's stamp whoever pays is drinking). */
export const bodyOf = (color: string | undefined) => Math.max(0, AV_COLORS.indexOf(color as (typeof AV_COLORS)[number]));
/** And on one phone: the one tonight's people have in every game, by their place in the list. */
export const colorsHere = (people: readonly { id: string }[]) => spread(people, (_, i) => personColor(i));
