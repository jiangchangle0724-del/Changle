import { AV_COLORS, colorFor } from "../../../account/Avatar";

/**
 * Who looks like what on the limbo stage. Everyone keeps the colour the rest of the site gives them,
 * unless someone at the table has it already: then the nearest free one (four people in three oranges
 * could not be told apart). The hairstyle goes by the seat, so no two alike until there are more
 * people than styles, and a tap on someone changes it; that choice stays on this phone, by name. At a
 * table everyone picks their own, and the room tells the other phones and the TV (just its number).
 */

export type Look = { hair: number; shirt: string; trim: string; shorts: string; hairColor: string; shoe: string };

/** How many hairstyles there are (shapes.ts HAIRS; the checks count them). */
export const STYLES = 10;

/** Toy colours of the scene: one skin for everybody (a toy's, not anyone's), shorts, hair, trainers. */
export const SKIN = "#f3b890";
const SHORTS = ["#2f2b66", "#f3efff", "#1f4a6b", "#5a2a6b", "#3b3f8f", "#2a5b55"];
const HAIR = ["#2a1c2e", "#5b3320", "#17162b", "#8a4a24", "#c98a3e", "#3a2142", "#6e2f3f", "#241d3f", "#a34a3a", "#e6b45c"];
const SHOES = ["#ff5f7e", "#31b9ff", "#ffb82e", "#b072ff", "#22d3a6", "#ff8c42"];

const mix = (hex: string, to: string, k: number) => {
  const a = parseInt(hex.slice(1), 16);
  const b = parseInt(to.slice(1), 16);
  const ch = (s: number) => Math.round(((a >> s) & 255) + (((b >> s) & 255) - ((a >> s) & 255)) * k);
  return `#${((1 << 24) | (ch(16) << 16) | (ch(8) << 8) | ch(0)).toString(16).slice(1)}`;
};

/** Everyone's colour, by id: the one they come with, or the next free one when it's taken (they repeat only past fifteen). */
export function tableColors(people: { id: string; color: number }[]): Record<string, string> {
  const used = new Set<number>();
  const out: Record<string, string> = {};
  const n = AV_COLORS.length;
  // (first everyone whose own colour is free, in seat order, then the rest: a newcomer moves nobody)
  const later: { id: string; color: number }[] = [];
  for (const p of people) {
    const c = ((p.color % n) + n) % n;
    if (used.has(c)) later.push({ id: p.id, color: c });
    else {
      used.add(c);
      out[p.id] = AV_COLORS[c];
    }
  }
  for (const p of later) {
    let c = p.color;
    // (a stride of 4 lands on a colour that isn't its neighbour's)
    for (let i = 1; i <= n && used.has(c); i++) c = (p.color + i * 4) % n;
    if (used.has(c)) c = [...Array(n).keys()].find((k) => !used.has(k)) ?? p.color;
    used.add(c);
    out[p.id] = AV_COLORS[c];
  }
  return out;
}
export const nameHue = (name: string) => colorFor(name);

const KEY = "changle.limbo.looks.v1";
type Kept = Record<string, number>;
/** (private browsing has no storage: the looks last as long as the page) */
let page: Kept | null = null;
const read = (): Kept => {
  if (page) return page;
  try {
    const v = JSON.parse(localStorage.getItem(KEY) ?? "{}") as unknown;
    return v && typeof v === "object" && !Array.isArray(v) ? (v as Kept) : {};
  } catch {
    return {};
  }
};

/** The hairstyle this phone remembers for a name, if it does. */
export function styleOf(name: string): number | null {
  const k = read()[name];
  return typeof k === "number" && Number.isInteger(k) && k >= 0 ? k % STYLES : null;
}
/** The same, or else the seat's. */
export const lookOf = (name: string, seat: number) => styleOf(name) ?? seat % STYLES;
/** At a table: what they picked on their own phone (the room says), or else the seat's. */
export const lookAt = (looks: Record<string, number> | undefined, id: string, seat: number) => (looks?.[id] ?? seat) % STYLES;
/** Remember a hairstyle for a name on this phone (nothing leaves it). */
export function keepStyle(name: string, style: number) {
  const all = { ...read() };
  delete all[name];
  all[name] = style % STYLES;
  // (the last forty names: this is a party game, not an address book)
  const kept = Object.fromEntries(Object.entries(all).slice(-40));
  try {
    localStorage.setItem(KEY, JSON.stringify(kept));
  } catch {
    page = kept;
  }
}
/** Has anyone here changed how somebody looks yet? */
export const styled = () => Object.keys(read()).length > 0;

/** Everything about how someone looks, from their colour, their seat and their hairstyle. */
export function lookFor(color: string, seat: number, hair: number): Look {
  return {
    hair,
    shirt: color,
    trim: mix(color, "#ffffff", 0.62),
    shorts: SHORTS[seat % SHORTS.length],
    hairColor: HAIR[(hair * 3 + seat) % HAIR.length],
    shoe: SHOES[(seat * 5 + 1) % SHOES.length],
  };
}
