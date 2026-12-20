// C74: a hello by the hour, for the home's heading (web/app/ui/greeting.ts). No DOM, so it can be tested on Node.
export type Greeting = "greetLate" | "greetMorning" | "greetNoon" | "greetAfternoon" | "greetEvening";

/** Hello by the hour (0 to 23), as each language says it: Chinese has a midday hello; English morning lasts to noon. */
export function greetingOf(hour: number, lang: "zh" | "en"): Greeting {
  if (hour < 5) return "greetLate";
  if (hour < 11) return "greetMorning";
  if (hour < 13) return lang === "zh" ? "greetNoon" : hour < 12 ? "greetMorning" : "greetAfternoon";
  if (hour < 18) return "greetAfternoon";
  return "greetEvening";
}
