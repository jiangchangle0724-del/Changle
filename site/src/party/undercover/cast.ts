/**
 * 谁是卧底 · who's who at the table: a colour nobody else has (people say "the purple one"), and a hat.
 * Two at the table whose faces have the same colour elsewhere on the site get different ones here.
 */
import { colorFor } from "../../account/Avatar";
import { isXmas, propsOf, type Prop } from "../dj/crowd/moves";

export type Hat = Prop;
export type Member = { id: string; name: string; /** 0 to 14, in the order of AV_COLORS */ color: number; hat: Hat | null };

export const UC_ART = "/art/undercover/v1";

/** Far apart first: with a few people, nobody's colour is near anybody else's. */
const SPREAD = [0, 2, 8, 4, 5, 6, 3, 12, 10, 1, 7, 9, 13, 14, 11];
/** Colours a glance could mix up: never both at a table small enough to do without. */
const NEAR: Record<number, number[]> = { 0: [7, 10], 1: [13, 5], 2: [12, 9], 3: [11, 8], 4: [14, 6, 10], 5: [1, 12], 6: [9, 4], 7: [0, 11], 8: [13, 3], 9: [6, 2], 10: [0, 4], 11: [3, 7], 12: [2, 5], 13: [1, 8], 14: [4] };

/** Everyone's colour at this table: their own when nobody before them has it (or one like it), otherwise the clearest left. */
export function coloursOf(wanted: (number | null)[]): number[] {
  const out: number[] = [];
  const clash = (c: number) => out.includes(c) || (wanted.length <= 7 && out.some((o) => NEAR[o]?.includes(c)));
  for (const w of wanted) {
    let c = w ?? -1;
    if (c < 0 || clash(c)) c = SPREAD.find((k) => !clash(k)) ?? SPREAD.find((k) => !out.includes(k)) ?? SPREAD[out.length % SPREAD.length];
    out.push(c);
  }
  return out;
}

/** One phone: colours by seat, so a table's first few are as different as they get. */
export function castOf(players: { id: string; name: string }[], now = new Date()): Member[] {
  const hats = propsOf(players.map((p) => p.id), undefined, isXmas(now));
  const colours = coloursOf(players.map(() => null));
  return players.map((p, i) => ({ id: p.id, name: p.name, color: colours[i], hat: hats.get(p.id) ?? null }));
}

/** Online: the colour of their face everywhere else when it's free, and a crown for the host. */
export function castOnline(seats: { id: string; name: string; uid?: string | null; ac?: number }[], host: string | undefined, now = new Date()): Member[] {
  const hats = propsOf(seats.map((s) => s.id), host, isXmas(now));
  const colours = coloursOf(seats.map((s) => (s.uid ? (s.ac ?? 0) : colorFor(s.id))));
  return seats.map((s, i) => ({ id: s.id, name: s.name, color: colours[i], hat: hats.get(s.id) ?? null }));
}
