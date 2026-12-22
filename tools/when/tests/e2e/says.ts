// How the page says a time, for tests that look for it.
import { partLabel, weekdayLabel, type Day, type Part } from "../../src/engine";

/** "周六晚上": a time as the table and its button say it. */
export const shown = (day: Day, part: Part): string => `${weekdayLabel(day, "zh")}${partLabel(part, "zh")}`;
