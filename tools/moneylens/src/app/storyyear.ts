import type { Day } from "../core/dates";

/** The year a story is told of on a day (yearstory.ts): this one from 10 December on, last year's through January; none in between. */
export function storyYear(today: Day): string | null {
  const day = today.slice(5), year = Number(today.slice(0, 4));
  return day >= "12-10" ? String(year) : day <= "01-31" ? String(year - 1) : null;
}
