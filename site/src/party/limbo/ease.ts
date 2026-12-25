import type { LimboPick } from "./guide";

/**
 * 横杆高两格: for whoever is stiff, small or old, a bar of their own two notches higher than everybody
 * else's (the rules have the angles: shared/engine/games/limbo.ts `easedAngle`). It is picked before a
 * game: on one phone for anyone, at a table each for themselves. This phone remembers it by name, as
 * it does how somebody looks (scene3d/looks.ts); at a table the room is told, and nobody else.
 */

const KEY = "changle.limbo.ease.v1";
/** (private browsing has no storage: it lasts as long as the page) */
let page: string[] | null = null;
const read = (): string[] | null => {
  if (page) return page;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "null") as unknown;
    return Array.isArray(v) ? v.filter((n): n is string => typeof n === "string") : null;
  } catch {
    return null;
  }
};

/** Does this name have the bar two notches higher on this phone? */
export const easedHere = (name: string) => !!read()?.includes(name);
/** Remember that these names do, or don't. (Saying it for nobody still says that somebody has seen the switch.) */
export function keepEase(names: string[], on: boolean) {
  // (the last forty names: this is a party game, not an address book)
  const kept = [...(read() ?? []).filter((n) => !names.includes(n)), ...(on ? names : [])].slice(-40);
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    page = kept;
  }
}
/** Has anyone here seen the switch yet? Until then the stage says that there is something to tap for. */
export const easeSeen = () => read() !== null;

/** The ways to play that have a bar the phone sets: not blind lean, and not a real one (whoever holds it can lift it). */
export const hasEase = (mode: LimboPick) => mode !== "blind" && mode !== "bar";

/** A few names in a row. */
export const namesOf = (names: string[], zh: boolean) => (zh ? names.join("、") : names.length < 2 ? names.join("") : `${names.slice(0, -1).join(", ")} and ${names[names.length - 1]}`);

/**
 * How far back somebody leans on a stage they share with the others, under the table's one bar
 * (`shared`): somebody whose `own` is higher leans as much further there as that bar is lower, so
 * that at their own angle they are at the bar, and nobody's head is in it. The number is never shown.
 */
export const onSharedBar = (lean: number, own: number, shared: number) => (own >= shared ? lean : Math.min(90, (lean * shared) / own));

/** The mark by a name over a head, where there is no room for words. */
export const EASE_MARK = "↑2";
/** ...and after one in a list: in words, where three characters say it. */
export const easeWord = (zh: boolean) => (zh ? "高两格" : EASE_MARK);
