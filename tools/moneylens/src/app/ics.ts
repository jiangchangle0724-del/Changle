/**
 * Days for the person's own calendar, as a file it takes (iCalendar, RFC 5545): made on this device when it is asked
 * for. It says what the person will read on those days, and nothing of the vault besides.
 */
import { addDays, type Day } from "../core/dates";

/** What a value may not have in it as it is. */
const escaped = (text: string): string => text.replace(/[\\;,]/g, "\\$&").replace(/\r?\n/g, "\\n").replace(/\p{Cc}/gu, " ");
/** A line of the file is 75 bytes at most; the rest goes on under it, after a space. No letter is cut in two. */
function folded(line: string): string {
  const size = (text: string): number => new TextEncoder().encode(text).length, out: string[] = [];
  let at = "", had = 0;
  for (const letter of line) {
    const more = size(letter);
    if (had + more > 75) (out.push(at), (at = " "), (had = 1));
    at += letter;
    had += more;
  }
  return [...out, at].join("\r\n");
}

/**
 * `id`: a new one each time, of this event alone; one the calendar has already is the same event, put right. `monthly`: on
 * this day of every month from then on (a day past the 28th is not in every month). `link`: with the way to the app.
 */
export type Event = { day: Day; title: string; words: string; id: string; monthly?: true; link?: boolean };
/** `before`: how many days before each the calendar reminds; `hour`: when, in the day (nine in the morning). */
export function daysFile(events: readonly Event[], { before, hour = 9, made }: { before: number; hour?: number; made: Date }): string {
  const date = (d: Day): string => d.replace(/-/g, ""), remind = hour - before * 24;
  return ["BEGIN:VCALENDAR", "VERSION:2.0", "PRODID:-//changle.ca//MoneyLens//EN", "CALSCALE:GREGORIAN", ...events.flatMap(({ day, title, words, id, monthly, link }) => [
    "BEGIN:VEVENT", `UID:${id}@money.changle.ca`, `DTSTAMP:${made.toISOString().replace(/[-:]|\.\d{3}/g, "")}`,
    `DTSTART;VALUE=DATE:${date(day)}`, `DTEND;VALUE=DATE:${date(addDays(day, 1))}`, ...(monthly ? ["RRULE:FREQ=MONTHLY"] : []), "TRANSP:TRANSPARENT",
    `SUMMARY:${escaped(title)}`, `DESCRIPTION:${escaped(words)}`, ...(link ? ["URL:https://money.changle.ca/"] : []),
    "BEGIN:VALARM", "ACTION:DISPLAY", `DESCRIPTION:${escaped(title)}`, `TRIGGER:${remind < 0 ? "-" : ""}PT${Math.abs(remind)}H`, "END:VALARM",
    "END:VEVENT",
  ]), "END:VCALENDAR"].map(folded).join("\r\n") + "\r\n";
}
