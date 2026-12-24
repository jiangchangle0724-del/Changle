/**
 * The bar at the bottom keeps your place: the games and the tools are where you left them when you come
 * back, as an iPhone's own tab bars do, and a place you haven't been to opens at its top. (The wishlist and
 * your page ask the server for what they show, so they start from the top each time.)
 */
import { bare } from "../i18n";
import type { Place } from "./Dock";

const KEEPS: Place[] = ["party", "tools"];
const left: Partial<Record<Place, number>> = {};
let next = 0;
/** the place that is up, or was before another page */
let up: Place = "party";
/** the game at the front of the table: now, and when the table was left for another place */
let front = "";
let kept = "";

/** The bar was tapped: this place is left as it is, for that one. */
export function leavePlace(from: Place, to: Place) {
  left[from] = window.scrollY;
  if (from === "party") kept = front;
  arrive(to);
}
function arrive(at: Place) {
  up = at;
  next = KEEPS.includes(at) ? (left[at] ?? 0) : 0;
}
// the phone's back button, from another place to the games it was opened on (router.ts, goPlace): they are as they were left
// too. (Here, as this file loads: the page is drawn anew right after the router has heard of it.)
if (typeof window !== "undefined") window.addEventListener("popstate", () => up !== "party" && bare(window.location.pathname) === "/" && arrive("party"));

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

/** A card opened by its address: the table under it is turned to that game, so closing the card leaves it in front. */
export const turnTo = (id: string) => void (kept = id);

/** The game that was at the front when the bar took us elsewhere: the table comes back as it was. (After a game it serves the next one instead.) */
export const dishLeft = () => kept;
