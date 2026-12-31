// C74: a hello by the hour, for the home's heading (web/app/ui/greeting.ts). No DOM, so it can be tested on Node.
import type { Day } from "../core/dates";

export type Greeting = "greetLate" | "greetMorning" | "greetNoon" | "greetAfternoon" | "greetEvening" | "greetNewYear";

/** The first day of the lunar year, for the years to come. */
const LUNAR: readonly Day[] = ["2027-02-06", "2028-01-26", "2029-02-13", "2030-02-03"];
/** Whether the day has a hello of its own: the year's first, and in Chinese the lunar year's too. */
export const newYear = (day: Day, lang: "zh" | "en"): boolean => day.endsWith("-01-01") || (lang === "zh" && LUNAR.includes(day));

/** Hello by the hour (0 to 23), as each language says it: Chinese has a midday hello; English morning lasts to noon. */
export function greetingOf(hour: number, lang: "zh" | "en"): Greeting {
  if (hour < 5) return "greetLate";
  if (hour < 11) return "greetMorning";
  if (hour < 13) return lang === "zh" ? "greetNoon" : hour < 12 ? "greetMorning" : "greetAfternoon";
  if (hour < 18) return "greetAfternoon";
  return "greetEvening";
}
