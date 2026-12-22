/**
 * 猜歌名 · how everyone looks: the site's 骰子团子 (online/table/Guest.tsx) in the colour they have
 * everywhere tonight, each with something of their own on. One phone deals the hats; at a table of
 * phones it's whatever they picked for themselves.
 */
import { personColor } from "../../lib/people";
import { HATS, SEAT_COLORS, seedColor, type Hat } from "../../shared/looks";
import type { SeatView } from "../../shared/protocol";
import { isXmas, propsOf, type Prop } from "../dj/crowd/moves";

export type Look = {
  /** which of the site's colours, and the colour itself */
  c: number;
  color: string;
  hat: Hat;
  /** the table's host */
  crown?: boolean;
  /** what the big screen's 3D floor puts on them (it has fewer things to wear) */
  prop: Prop;
};

/** the hats the 3D floor has too */
const WORN: Partial<Record<Hat, Prop>> = { party: "hat", phones: "phones", shades: "shades", bow: "bow", bunny: "bunny", cat: "cat", sprout: "sprout", beanie: "cap", santa: "santa" };
const SEASONAL: Hat[] = ["santa", "ram"];

/** Something of their own for each, the same all night, no two alike while there's enough to go round; at Christmas every other one gets the red hat. */
export function dealHats(ids: string[], xmas: boolean, from: readonly Hat[] = HATS): Map<string, Hat> {
  const pile = from.filter((h) => !SEASONAL.includes(h));
  const out = new Map<string, Hat>();
  const used = new Set<Hat>();
  ids.forEach((id, i) => {
    if (xmas && i % 2 === 1) return void out.set(id, "santa");
    let h = 5;
    for (const ch of id) h = (h * 33 + ch.charCodeAt(0)) >>> 0;
    if (used.size >= pile.length) used.clear();
    let hat = pile[h % pile.length];
    for (let j = 1; used.has(hat); j++) hat = pile[(h + j) % pile.length];
    used.add(hat);
    out.set(id, hat);
  });
  return out;
}

/** One phone: tonight's people in the colours they have everywhere on it (their place in the list). */
export function looksOf(ids: string[], today = new Date()): Map<string, Look> {
  const hats = dealHats(ids, isXmas(today));
  return new Map(ids.map((id, i) => [id, { c: i % SEAT_COLORS.length, color: personColor(i), hat: hats.get(id)!, prop: "sprout" }]));
}

/** A table's seats: the colour nobody else there has, and what each picked to wear. */
export function looksOfSeats(seats: SeatView[], host: string | undefined, today = new Date()): Map<string, Look> {
  const ids = seats.map((s) => s.id);
  const hats = dealHats(ids, isXmas(today), Object.keys(WORN) as Hat[]);
  const props = propsOf(ids, host, isXmas(today));
  return new Map(
    seats.map((s) => {
      const hat = s.h ?? hats.get(s.id)!;
      const crown = s.id === host;
      const c = (s.c ?? seedColor(s.id)) % SEAT_COLORS.length;
      return [s.id, { c, color: SEAT_COLORS[c], hat, crown, prop: crown ? "crown" : (WORN[hat] ?? props.get(s.id) ?? "sprout") }];
    }),
  );
}
