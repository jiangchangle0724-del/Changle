import type { Entry } from "../core/analytics";
import { monthOf, type Day } from "../core/dates";
import type { overviewData } from "./overview";

export const MIN_LINES = 20;

type ClassifiedMonth = ReturnType<typeof overviewData>;
export function wholeMove(entry: Entry, kindOf: ClassifiedMonth["kindOf"]): boolean {
  return !!entry.pair || (entry.splits?.length
    ? entry.splits.every((part) => kindOf(part.category ?? "") === "transfer")
    : kindOf(entry.category ?? "") === "transfer");
}

/** Reuse this month's classified lines. A transfer, a future posting or an
 * excluded account must not reserve a row that the engine cannot fill. */
export function hasActivity(data: ClassifiedMonth, today: Day, excluded: Set<string>): boolean {
  const counts = new Map<string, number>();
  const first = monthOf(today) + "-01";
  for (const e of data.entries) {
    if (e.posted < first || e.posted > today || excluded.has(e.account) || wholeMove(e, data.kindOf)) continue;
    const count = (counts.get(e.currency) ?? 0) + 1;
    if (count >= MIN_LINES) return true;
    counts.set(e.currency, count);
  }
  return false;
}
