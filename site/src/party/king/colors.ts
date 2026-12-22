import { AV_COLORS, colorFor } from "../../account/Avatar";
import { spread } from "./who";

/** Everyone's colour at this table: the one their face has everywhere else on the site, where no two would look alike. */
export const colorsOf = (people: readonly { id: string; name: string; uid?: string; ac?: number }[]) => spread(people, (p) => AV_COLORS[(p.ac ?? colorFor(p.uid || p.name)) % AV_COLORS.length]);
