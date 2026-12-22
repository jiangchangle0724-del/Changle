/** People who have been at this phone's table before, newest first: a name tapped is a name not typed. Kept on this phone only. */
import { isHat, type Hat } from "../shared/looks";
import { seatNumber } from "./people";

export type Regular = { name: string; c?: number; h?: Hat };
const KEY = "changle.people";
const MANY = 24;

export function regulars(): Regular[] {
  try {
    const list = JSON.parse(localStorage.getItem(KEY) ?? "[]");
    if (!Array.isArray(list)) return [];
    return list.flatMap((p: Regular) => (typeof p?.name === "string" && p.name ? [{ name: p.name.slice(0, 14), ...(typeof p.c === "number" ? { c: p.c } : {}), ...(isHat(p.h) ? { h: p.h } : {}) }] : [])).slice(0, MANY);
  } catch {
    return [];
  }
}

/** Tonight's named people go to the front, as they look now. */
export function remember(people: readonly Regular[]) {
  const now = people.filter((p) => p.name && !seatNumber(p.name)).map(({ name, c, h }) => ({ name, c, h }));
  if (!now.length) return;
  try {
    localStorage.setItem(KEY, JSON.stringify([...now, ...regulars().filter((r) => !now.some((p) => p.name === r.name))].slice(0, MANY)));
  } catch {
    /* private window: they are typed again next time */
  }
}

export function forgetRegulars() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    /* nothing kept, nothing to forget */
  }
}
