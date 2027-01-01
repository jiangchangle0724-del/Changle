// What a trip is called (Trips.tsx, and wherever else one is spoken of): its place, or the country (or two) where it was
// one away from here and more than a town of it. A Chinese name has the English one beside it.
import type { Area } from "../../../src/app/towns";
import type { Trip } from "../../../src/app/trips";
import { getLang } from "../i18n";

export type Named = { main: string; english: string };
export const named = (a: { zh: string; en: string }): Named => (getLang() === "zh" && a.zh ? { main: a.zh, english: a.en } : { main: a.en, english: "" });
export const whole = ({ main, english }: Named): string => (english ? `${main} ${english}` : main);
export const comma = (): string => (getLang() === "zh" ? "、" : ", ");
/** `also`: the other places of it, or, of a country, all of its towns. */
export function placeOf(trip: Trip): Named & { also: readonly Area[] } {
  const [first, ...rest] = trip.places;
  if (!trip.lands || !rest.length) return { ...named(first!), also: rest };
  const zh = getLang() === "zh", two = trip.lands.slice(0, 2);
  return { main: two.map((l) => (zh ? l.zh : l.en)).join(comma()), english: zh ? two.map((l) => l.en).join(", ") : "", also: trip.places };
}
export const tripName = (trip: Trip): string => whole(placeOf(trip));
