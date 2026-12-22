// How a gathering's days are laid out on a phone: days across the top, periods down the side, at
// most seven columns, so two weeks fit on one screen (until 2026-12-21 every day was a row of its
// own, and two weeks were three screens). A block is one band of the grid; its groups stand side
// by side with a space between them, a week each when only a few weekdays are asked about.
import { addDays, daysBetween, weekday } from "./time";
import type { Day } from "./types";

/** One band of the grid: groups of columns, left to right. A null is a column with no day asked about. */
export type Block = (Day | null)[][];

/** The most columns a phone has room for. */
export const COLUMNS = 7;
/** This many days apart or more, and a space goes between two days of a short list (Sunday to the next Saturday). */
const APART = 3;

/** Monday of the week a day is in. */
const mondayOf = (day: Day): Day => addDays(day, -((weekday(day) + 6) % 7));

/**
 * The days (in order) as blocks.
 *   Up to seven of them: one block, with a space where days are far apart.
 *   More, on three weekdays or fewer (every weekend for a month): a group for each week, as many
 *   side by side as fit, so a Saturday stays beside its Sunday.
 *   Otherwise: seven days from the first one, seven from there, and so on, each weekday in one
 *   column all the way down; weekdays nobody asks about get no column.
 */
export function gridBlocks(days: readonly Day[], columns = COLUMNS): Block[] {
  if (days.length === 0) return [];
  if (days.length <= columns) {
    const groups: Day[][] = [[days[0]]];
    for (let i = 1; i < days.length; i++) {
      if (daysBetween(days[i - 1], days[i]) >= APART) groups.push([]);
      groups[groups.length - 1].push(days[i]);
    }
    return [groups];
  }
  const asked = new Set(days);
  const few = new Set(days.map(weekday)).size <= 3;
  // the weeks: from Monday when only a few weekdays are asked about, from the first day otherwise
  const start = few ? mondayOf(days[0]) : days[0];
  const last = days[days.length - 1];
  const weeks: Day[][] = [];
  for (let from = start; from <= last; from = addDays(from, 7)) weeks.push(Array.from({ length: 7 }, (_, i) => addDays(from, i)));
  const used = Array.from({ length: 7 }, (_, i) => i).filter((i) => weeks.some((week) => asked.has(week[i])));
  const groups = weeks.map((week) => used.map((i) => (asked.has(week[i]) ? week[i] : null))).filter((group) => group.some(Boolean));
  const across = Math.max(1, Math.floor(columns / used.length));
  const blocks: Block[] = [];
  for (let i = 0; i < groups.length; i += across) blocks.push(groups.slice(i, i + across));
  return blocks;
}

/** The columns of a block in order, its spaces left out. */
export const columnsOf = (block: Block): (Day | null)[] => block.flat();

/** The most columns any block has: every block is drawn on that many, so columns line up. */
export const widest = (blocks: readonly Block[]): number => Math.max(1, ...blocks.map((block) => columnsOf(block).length));
