/**
 * The shops in the cities' own lists (core/places.ts), for a line that nothing else files: a file of its own, fetched when
 * there is such a line or a statement is chosen (web/app/ui/places.ts), and never before the app is on the screen. Until it
 * is here those lines are only not filed yet, as they were before there was such a list.
 */
import { placesOf } from "../core/places";
import { goByPlaces } from "./ledger";

/** Put here by the build: the path of the file, under /assets/ (scripts/build-app.mjs). */
declare const PLACES: string;

/** Fetches them. True when they are here now and were not before. */
export async function bringPlaces(): Promise<boolean> {
  const answer = await fetch(PLACES);
  if (!answer.ok) throw new Error(`places: ${answer.status}`);
  return goByPlaces(placesOf(new Uint8Array(await answer.arrayBuffer())));
}
