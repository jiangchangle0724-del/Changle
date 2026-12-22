import { nyeNow } from "../../router";
import { isXmas } from "../dj/crowd/moves";

/** What everybody on the stage wears, the mascot too: Santa hats up to Boxing Day, paper cones from then until New Year's Day; the rest of the year their own hair. */
export type Festive = "xmas" | "nye" | null;

export const festiveNow = () => festiveOn(nyeNow());
export const festiveOn = (d: Date): Festive => (isXmas(d) ? "xmas" : d.getMonth() === 11 || (d.getMonth() === 0 && d.getDate() === 1) ? "nye" : null);
