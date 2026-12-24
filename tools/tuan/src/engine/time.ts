// Vancouver time is UTC-7 all year: B.C. stopped changing its clocks on 8 March 2026. The offset is
// written once, here; nothing asks a phone's or the server's time-zone table (some still say UTC-8
// in winter). The same rule as 约时间 (tools/when/src/engine/time.ts).

const OFFSET_MS = -7 * 3_600_000;

/** The day in Vancouver at this moment: "2026-11-13". */
export const vancouverDay = (ms: number): string => new Date(ms + OFFSET_MS).toISOString().slice(0, 10);

/** The day so many after this one ("2026-12-31", 1: "2027-01-01"). */
export const dayAfter = (day: string, days: number): string => new Date(Date.parse(`${day}T12:00:00Z`) + days * 86_400_000).toISOString().slice(0, 10);

/** Whether that's a day there is ("2026-02-30" isn't). */
export const realDay = (day: unknown): day is string => typeof day === "string" && /^\d{4}-\d{2}-\d{2}$/.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`)) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;

/** The day and the time on Vancouver's clock at this moment: "2026-11-13 15:26". */
export const vancouverClock = (ms: number): string => new Date(ms + OFFSET_MS).toISOString().slice(0, 16).replace("T", " ");

/** The hour on Vancouver's clock at this moment, 0 to 23. */
export const vancouverHour = (ms: number): number => new Date(ms + OFFSET_MS).getUTCHours();

/** The moment a Vancouver wall-clock time happens: vancouverTime("2026-11-20", 18, 0). */
export function vancouverTime(day: string, hour: number, minute = 0): number {
  const [y, m, d] = day.split("-").map(Number);
  return Date.UTC(y, m - 1, d, hour, minute) - OFFSET_MS;
}

/** Vancouver's clock as a date-and-time field writes it ("2026-11-20T20:00"), whatever time zone the phone is set to. */
export const toField = (ms: number): string => vancouverClock(ms).replace(" ", "T");
/** …and the moment such a field says, or null when it doesn't say one. */
export function fromField(text: string): number | null {
  const m = /^(\d{4}-\d{2}-\d{2})T(\d{2}):(\d{2})/.exec(text);
  return m ? vancouverTime(m[1], Number(m[2]), Number(m[3])) : null;
}
