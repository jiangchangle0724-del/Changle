// Once the time is set: what the words for the group chat say (copy.ts writes them), and the way
// on to 随便 (changle.ca/eat) to choose where to eat.
import type { ResultWords } from "./copy";
import { counted, type Tally } from "./rank";
import { clock24 } from "./slots";
import { daysBetween } from "./time";
import type { Day, Part, Person } from "./types";
import type { Weather } from "./weather";

/**
 * What the words for the group say about the time that was set (copy.ts writes them): who is free
 * for it, and who will try, as the page counts them. `from` and `to`: the minutes, when
 * the time was set to them. `weather`: its forecast, where the forecast reaches it.
 */
export function resultWords(input: { title: string; day: Day; part: Part; from?: number; to?: number; tally: Tally; people: readonly Person[]; url: string; weather?: Weather | null; starts?: readonly number[]; missing?: readonly string[]; late?: number; call?: ResultWords["call"]; weekly?: ResultWords["weekly"]; /** by their ids */ away?: readonly string[]; skipped?: readonly Day[]; where?: string; vote?: boolean }): ResultWords {
  const { yes, maybe } = counted(input.tally);
  const named = (ids: readonly string[]) => ids.map((id) => input.people.find((p) => p.id === id)?.name ?? "").filter(Boolean);
  return {
    title: input.title,
    url: input.url,
    day: input.day,
    part: input.part,
    from: input.from,
    to: input.to,
    coming: yes.length,
    asked: input.people.length,
    maybe: named(maybe),
    weather: input.weather ?? null,
    starts: input.starts ?? [],
    missing: input.missing ?? [],
    late: input.late ?? 0,
    ...(input.call ? { call: input.call } : {}),
    ...(input.weekly ? { weekly: input.weekly, away: named(input.away ?? []), skipped: input.skipped ?? [] } : {}),
    ...(input.where ? { where: input.where } : {}),
    ...(input.vote ? { vote: true } : {}),
  };
}

/**
 * The meal 随便 starts from: 宵夜 at 0:30 in the early hours, 早茶 at 10:00 in the morning, lunch at
 * noon (and for the half days' morning and afternoon), afternoon tea at 15:00, dinner at 18:30
 * otherwise. Changeable there.
 */
const MEAL: Partial<Record<Part, string>> = { dawn: "0:30", morning: "10:00", noon: "12:00", am: "12:00", pm: "12:00", afternoon: "15:00" };
/** "18:30". With `from` (a time set to the minute, narrower than its period), it starts then instead. */
export const mealTime = (part: Part, from?: number): string => (from !== undefined ? clock24(from) : (MEAL[part] ?? "18:30")).padStart(5, "0");

/** 随便 plans a meal up to four weeks ahead (PLAN_DAYS in tools/suibian/src/engine/clock.ts, since 2026-12-22). */
export const EAT_DAYS_AHEAD = 27;

/** How the day that was set sits against today: already past, close enough for 随便, or too far for now. */
export function eatWhen(day: Day, today: Day): "past" | "open" | "later" {
  const ahead = daysBetween(today, day);
  return ahead < 0 ? "past" : ahead <= EAT_DAYS_AHEAD ? "open" : "later";
}

/**
 * Where the host opens a table in 随便: it starts from the day, the meal's time and what it's for
 * (friends), which 随便 reads since 2026-12-21; and it says so on this gathering's ticket (`code`,
 * src/ticket.ts), whose people come to the table from there.
 */
export function eatLink(input: { code: string; day: Day; part: Part; from?: number }): string {
  return `/eat/?${new URLSearchParams({ from: "when", date: input.day, time: mealTime(input.part, input.from), occasion: "friends", ticket: input.code })}`;
}
/** Its table, for everyone on the ticket: to have a say, or to see what was said. */
export const tableLink = (code: string, table: string): string => `/eat/r/${table}?${new URLSearchParams({ from: "when", ticket: code })}`;
