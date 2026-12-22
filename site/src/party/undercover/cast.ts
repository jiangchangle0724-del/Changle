/**
 * 谁是卧底 · who's who at the table: a colour nobody else has (people say "the purple one"), and a hat.
 * Two at the table whose faces have the same colour elsewhere on the site get different ones here.
 */
import { colorFor } from "../../account/Avatar";
import { isXmas, propsOf, type Prop } from "../dj/crowd/moves";
import { coloursOf } from "./colours";

export type Hat = Prop;
export type Member = { id: string; name: string; /** 0 to 14, in the order of AV_COLORS */ color: number; hat: Hat | null };

export const UC_ART = "/art/undercover/v1";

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
