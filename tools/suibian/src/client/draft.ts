// What this phone keeps between the home page and its table, for this visit only (half an hour, in
// sessionStorage): the line and what it set, the table it opened, the dishes picked at home.
import type { CantId, CuisineId, OccasionId } from "../engine";
import type { Ticket } from "./ticket";
import type { Ask } from "./ui/Finding";

const KEPT = 30 * 60_000;

function keep(key: string, value: unknown) {
  try {
    if (value === null) sessionStorage.removeItem(`suibian:${key}`);
    else sessionStorage.setItem(`suibian:${key}`, JSON.stringify({ value, at: Date.now() }));
  } catch {
    // Private mode or storage off: nothing to come back to, no harm.
  }
}
function kept<T>(key: string): T | null {
  try {
    const x = JSON.parse(sessionStorage.getItem(`suibian:${key}`) ?? "null") as { value?: T; at?: number } | null;
    return x && Date.now() - (x.at ?? 0) < KEPT ? (x.value ?? null) : null;
  } catch {
    return null;
  }
}
const one = <T>(key: string) => ({ get: () => kept<T>(key), set: (value: T | null) => keep(key, value) });

/** The line as typed, to change after a look at the places. */
export const line = one<string>("line");

/** The table this phone's last line opened: the next line asks again there, while it's nobody else's. */
export const askedTable = one<string>("asked");

/** The ticket in 约时间 the home page was opened from, when that meal is, and what it's for (ticket.ts). */
export const meal = one<Meal>("meal");
export interface Meal {
  ticket: Ticket;
  at: number;
  occasion: OccasionId;
}

/** What the home page had when it went to the places. */
export interface Draft {
  at: number | null;
  occasion: OccasionId;
  likes: CuisineId[];
  /** What a line set, not a tap: the next line starts without it. */
  said: { at: boolean; occasion: boolean };
}
export const draft = one<Draft>("draft");

/** Foods picked on the home page's table, for this phone's own first round at the table it opens next. */
const likes = one<unknown>("likes");
export const keepLikes = (picked: string[]) => likes.set(picked.length ? picked : null);
/** Takes them back, once. */
export function takeLikes(): string[] {
  const mine = likes.get();
  likes.set(null);
  return Array.isArray(mine) ? mine.filter((x): x is string => typeof x === "string") : [];
}

/** The table a line just opened, until it says something itself: its page goes on showing the search. `openOnly`: the line asked for what is open ("还开着的"), so its list starts without the closed ones. `cant`: it asked for something nobody can tell us about a place (安静), and the list says so. `ask`: what it is looking for. */
export const opening: { code: string; openOnly: boolean; cant: CantId | ""; ask: Ask | null } = { code: "", openOnly: false, cant: "", ask: null };
/** Asked once, by the list. */
export function take(): { openOnly: boolean; cant: CantId | "" } {
  const { openOnly, cant } = opening;
  Object.assign(opening, { openOnly: false, cant: "" });
  return { openOnly, cant };
}
