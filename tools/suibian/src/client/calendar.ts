// A planned meal into the phone's calendar (Steve, 2026-12-02): an .ics file for iPhone and Mac,
// whose calendar opens it, and Google Calendar's own page everywhere else.

export interface MealEvent {
  /** Unique for this meal, so adding it twice changes it rather than doubling it. */
  uid: string;
  title: string;
  /** When it starts (ms since epoch) and for how long. */
  at: number;
  minutes: number;
  address?: string;
  /** The place on a map. */
  url?: string;
  note?: string;
}

/** 2026-12-06 02:30 UTC → "20261206T023000Z". */
const utc = (ms: number) => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");

/** RFC 5545 text: backslashes, semicolons, commas and line breaks escaped. */
const esc = (s: string) => s.replace(/\\/g, "\\\\").replace(/;/g, "\\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");

/** Lines longer than 75 bytes go on, after a line break and a space (RFC 5545 §3.1). */
function fold(line: string): string {
  const bytes = new TextEncoder();
  const out: string[] = [];
  let cur = "";
  let size = 0;
  for (const ch of Array.from(line)) {
    const n = bytes.encode(ch).length;
    if (size + n > (out.length ? 74 : 75)) {
      out.push(cur);
      cur = "";
      size = 0;
    }
    cur += ch;
    size += n;
  }
  out.push(cur);
  return out.join("\r\n ");
}

export function ics(e: MealEvent, now = Date.now()): string {
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//changle.ca//suibian//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${esc(e.uid)}`,
    `DTSTAMP:${utc(now)}`,
    `DTSTART:${utc(e.at)}`,
    `DTEND:${utc(e.at + e.minutes * 60_000)}`,
    `SUMMARY:${esc(e.title)}`,
    ...(e.address ? [`LOCATION:${esc(e.address)}`] : []),
    ...(e.url ? [`URL:${e.url}`] : []),
    ...(e.note || e.url ? [`DESCRIPTION:${esc([e.note, e.url].filter(Boolean).join("\n"))}`] : []),
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(fold).join("\r\n")}\r\n`;
}

export function googleCalendarUrl(e: MealEvent): string {
  const q = new URLSearchParams({
    action: "TEMPLATE",
    text: e.title,
    dates: `${utc(e.at)}/${utc(e.at + e.minutes * 60_000)}`,
    ...(e.address ? { location: e.address } : {}),
    details: [e.note, e.url].filter(Boolean).join("\n"),
  });
  return `https://calendar.google.com/calendar/render?${q}`;
}

/** iPhone, iPad and Mac open an .ics in their own calendar; the rest get Google's page. */
export const opensIcs = () => /iPhone|iPad|iPod|Macintosh/.test(navigator.userAgent);
