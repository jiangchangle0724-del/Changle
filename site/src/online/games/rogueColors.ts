import { AV_COLORS, colorFor } from "../../account/Avatar";
import type { SeatView } from "../../shared/protocol";

/**
 * AV_COLORS by what the eye calls them: pinks, ambers, greens, blues, violets, limes, reds. The first
 * of each is the one the home page gives people (games/rogueArt.ts, SOLO_COLORS).
 */
const FAMILIES = [[4, 14], [2, 12], [1, 13], [3, 8, 11], [0, 7, 10], [5], [6, 9]];
const familyOf = (c: number) => FAMILIES.findIndex((f) => f.includes(c));

/**
 * Everyone's 团子 colour: their own, the one their face has everywhere else, unless somebody at the
 * table already has one like it; then the first family nobody has, and with more than seven people
 * whatever is still free. At this table people are told apart by colour, across the room.
 */
export function tableColors(players: readonly SeatView[]): Record<string, number> {
  const n = AV_COLORS.length;
  const out: Record<string, number> = {};
  const taken = new Set<number>();
  const give = (id: string, c: number) => {
    out[id] = c;
    taken.add(c);
  };
  const own = (s: SeatView) => (s.uid ? (s.ac ?? 0) : colorFor(s.id)) % n;
  const used = (f: number) => [...taken].some((c) => familyOf(c) === f);
  for (const s of players) if (!used(familyOf(own(s)))) give(s.id, own(s));
  for (const s of players) {
    if (out[s.id] !== undefined) continue;
    const fresh = FAMILIES.find((_, f) => !used(f));
    if (fresh) give(s.id, fresh[0]);
    else {
      let c = own(s);
      for (let k = 0; k < n && taken.has(c); k++) c = (c + 1) % n;
      give(s.id, c);
    }
  }
  return out;
}
