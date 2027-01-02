/**
 * 谁是卧底 · who's who at the table: everyone's own colour, the one they have everywhere tonight
 * (people say "the purple one"), and something on their head.
 */
import { seatColor } from "../../account/Avatar";
import { freeColor, type Hat as Worn } from "../../shared/looks";
import type { SeatView } from "../../shared/protocol";
import { isXmas, PROPS, propsOf, type Prop } from "../dj/crowd/moves";

export type Hat = Prop;
export type Member = { id: string; name: string; /** by number, 0 to 14 (shared/looks.ts) */ color: number; hat: Hat | null; /** online: the mood they have put on (shared/loud.ts) */ feel?: SeatView["feel"]; /** online: the host keeps them quiet */ quiet?: boolean };

export const UC_ART = "/art/undercover/v1";

/** What someone chose to wear at the table, as it is called here; a hat that isn't drawn for this stage yet is left off. */
const WORN: Partial<Record<Worn, Hat>> = { party: "hat", phones: "phones", shades: "shades", bow: "bow", bunny: "bunny", cat: "cat", sprout: "sprout", beanie: "cap", santa: "santa" };

/** One phone: the colour and the hat they have on the home page and in every other game (lib/crowd.ts); something else to wear where theirs isn't drawn for this stage yet. */
export function castOf(players: { id: string; name: string; c?: number; h?: Worn }[], now = new Date()): Member[] {
  const hats = propsOf(players.map((p) => p.id), undefined, isXmas(now));
  const taken: number[] = [];
  const on = players.map((p) => (p.h && WORN[p.h]) ?? null);
  return players.map((p, i) => {
    const color = freeColor(taken, p.c ?? i);
    taken.push(color);
    const given = hats.get(p.id) ?? null;
    on[i] ??= given && given !== "santa" && on.includes(given) ? (PROPS.find((x) => !on.includes(x)) ?? given) : given;
    return { id: p.id, name: p.name, color, hat: on[i] };
  });
}

type Seat = Parameters<typeof seatColor>[0] & Pick<SeatView, "name" | "h" | "feel" | "quiet">;

/** Online: the seat's own colour and what it chose to wear; the host has the crown. (A rooms server from before 2026-12-21 gives no colours: then nobody has the same one here.) */
export function castOnline(seats: Seat[], host: string | undefined, now = new Date()): Member[] {
  const hats = propsOf(seats.map((s) => s.id), host, isXmas(now));
  const taken: number[] = [];
  return seats.map((s) => {
    const color = freeColor(taken, seatColor(s));
    taken.push(color);
    const hat = s.h && s.id !== host ? (WORN[s.h] ?? null) : (hats.get(s.id) ?? null);
    return { id: s.id, name: s.name, color, hat, feel: s.feel, quiet: s.quiet };
  });
}
