/**
 * The bar at the bottom keeps your place: the games and the tools are where you left them when you come
 * back, as an iPhone's own tab bars do, and a place you haven't been to opens at its top. (The wishlist and
 * your page ask the server for what they show, so they start from the top each time.)
 */
import type { Place } from "./Dock";

const KEEPS: Place[] = ["party", "tools"];
const left: Partial<Record<Place, number>> = {};
let next = 0;
/** the game at the front of the table: now, and when the table was left for another place */
let front = "";
let kept = "";

/** The bar was tapped: this place is left as it is, for that one. */
export function leavePlace(from: Place, to: Place) {
  left[from] = window.scrollY;
  if (from === "party") kept = front;
  next = KEEPS.includes(to) ? (left[to] ?? 0) : 0;
}

/** How far down the place that is opening was left (0 when it wasn't opened from the bar). */
export const placeLeft = () => next;

/** The place is up: there it goes, and whatever opens next starts at its top. */
export function toPlace() {
  window.scrollTo(0, next);
  next = 0;
}

/** This game has come to the front of the table. */
export function dishAtFront(id: string) {
  front = id;
  kept = "";
}

/** The game that was at the front when the bar took us elsewhere: the table comes back as it was. (After a game it serves the next one instead.) */
export const dishLeft = () => kept;
