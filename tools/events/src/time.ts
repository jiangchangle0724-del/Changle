// Vancouver time. Everything a person reads is in Vancouver's wall-clock time, with the offset in
// force on that day, from the time-zone database: -07:00 all year since B.C. kept daylight time
// (8 March 2026); -08:00 on older winter dates (the last change back was 2 November 2025).

export const TZ = "America/Vancouver";

// (PURE: the phone's script, which only adds days here, leaves it out: its own time zones may be old)
const fmt = /* @__PURE__ */ new Intl.DateTimeFormat("en-CA", {
  timeZone: TZ,
  hourCycle: "h23",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
  hour: "2-digit",
  minute: "2-digit",
  second: "2-digit",
});

export interface LocalParts {
  /** "2026-11-01" */
  date: string;
  hour: number;
  minute: number;
  second: number;
  /** Minutes east of UTC: -420 in summer, -480 in winter. */
  offset: number;
}

// The offset only changes on the hour, so it's looked up once an hour of time (Intl is slow: a step
// converts hundreds of times and has 10 ms of CPU in all).
const offsets = new Map<number, number>();

/** Since the clocks went forward for the last time, 8 March 2026 at 2 am, it's UTC-7 and stays so: no need to look it up. */
const FOR_GOOD = Date.UTC(2026, 2, 8, 10);

/** Vancouver's offset from UTC at an instant, in minutes (-420 in summer time). */
export function offsetAt(ms: number): number {
  if (ms >= FOR_GOOD) return -420;
  const hour = Math.floor(ms / 3600_000);
  let off = offsets.get(hour);
  if (off === undefined) {
    const at = hour * 3600_000;
    const p = Object.fromEntries(fmt.formatToParts(new Date(at)).map((x) => [x.type, x.value]));
    off = Math.round((Date.UTC(+p.year, +p.month - 1, +p.day, +p.hour, +p.minute, +p.second) - at) / 60_000);
    if (offsets.size > 5000) offsets.clear();
    offsets.set(hour, off);
  }
  return off;
}

/** The Vancouver date and time of an instant (epoch ms). */
export function vanParts(ms: number): LocalParts {
  const offset = offsetAt(ms);
  const d = new Date(Math.floor(ms / 1000) * 1000 + offset * 60_000);
  return { date: d.toISOString().slice(0, 10), hour: d.getUTCHours(), minute: d.getUTCMinutes(), second: d.getUTCSeconds(), offset };
}

const two = (n: number) => String(Math.abs(n)).padStart(2, "0");

/** "2026-11-01T19:30:00-07:00": an instant as Vancouver wall-clock time with that day's offset. */
export function vanIso(ms: number): string {
  const p = vanParts(ms);
  const sign = p.offset < 0 ? "-" : "+";
  return `${p.date}T${two(p.hour)}:${two(p.minute)}:${two(p.second)}${sign}${two(Math.trunc(p.offset / 60))}:${two(p.offset % 60)}`;
}

/**
 * The instant of a Vancouver wall-clock time, "2026-11-01T10:15" (seconds optional). In the hour
 * the clocks go back (01:00 to 02:00 happens twice) it's the first one; in the hour they skip
 * forward it lands an hour later, as a clock would.
 */
export function fromVan(local: string): number {
  const m = /^(\d{4})-(\d{2})-(\d{2})(?:[T ](\d{2}):(\d{2})(?::(\d{2}))?)?$/.exec(local.trim());
  if (!m) return NaN;
  const wall = Date.UTC(+m[1], +m[2] - 1, +m[3], +(m[4] ?? 0), +(m[5] ?? 0), +(m[6] ?? 0));
  // Guess with the offset an hour either side, keep the one that reads back as this wall time.
  for (const probe of [wall - 12 * 3600_000, wall + 12 * 3600_000]) {
    const t = wall - vanParts(probe).offset * 60_000;
    const back = vanParts(t);
    if (Date.UTC(+back.date.slice(0, 4), +back.date.slice(5, 7) - 1, +back.date.slice(8, 10), back.hour, back.minute, back.second) === wall) return t;
  }
  return wall - vanParts(wall).offset * 60_000;
}

/** "2026-11-01" plus n days. */
export function addDays(date: string, n: number): string {
  const t = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10)) + n * 86_400_000;
  return new Date(t).toISOString().slice(0, 10);
}

/** The window a run looks at: from the start of its Vancouver day to the end of the 14th day. */
export function windowOf(runId: string, days = 14): { from: string; to: string; fromMs: number; toMs: number } {
  const to = addDays(runId, days - 1);
  return { from: runId, to, fromMs: fromVan(runId), toMs: fromVan(addDays(to, 1)) };
}

/**
 * A place booked from early morning till night is a day, not hours: the PNE's calendar has the Vancouver Goldeneyes'
 * game of 12 January 2027 from 07:00 to 22:00 (their others are three hours), and nobody knows from it when the puck drops.
 */
export function bookedAllDay(ev: { start: string; end?: string | null; allDay?: boolean }): boolean {
  const { start, end, allDay } = ev;
  return !allDay && !!end && start.slice(0, 10) === end.slice(0, 10) && start.slice(11, 16) <= "08:00" && Date.parse(end) - Date.parse(start) >= 14 * 3_600_000;
}

/**
 * When it ends, when what the source says can't be: a party "31 December 21:30 to 31 January 00:30" is
 * over at half past midnight (a month typed wrong; Eventbrite, 24 December 2026), and a club's night isn't on
 * till eleven the next evening (Fortune Sound Club's "22:00 to 23:00", a day later): when it ends isn't said.
 * A show from 19:30 to 20:45 tomorrow is tonight's, its end typed a day late (Showpass's Laugh Gallery,
 * "every Thursday", 25 December 2026); if it was two evenings listed as one, the first is still right.
 * (A market or a festival from Friday evening to Saturday evening stays as it is.)
 */
export function nightsEnd(ev: { start: string; end?: string | null; allDay?: boolean; category?: string | null }): string | null {
  const { start, end, allDay } = ev;
  if (!end || allDay || start.length < 16 || end.length < 16) return end ?? null;
  const hours = (Date.parse(end) - Date.parse(start)) / 3_600_000;
  if (start.slice(11, 13) >= "18" && end.slice(11, 16) <= "06:00" && hours > 36) return vanIso(fromVan(`${addDays(start.slice(0, 10), 1)}T${end.slice(11, 16)}`));
  if (start.slice(11, 13) < "18") return end;
  if (ev.category === "nightlife") return hours > 12 && hours <= 48 ? null : end;
  return (ev.category === "shows" || ev.category === "concerts") && hours > 24 && hours <= 28 ? vanIso(Date.parse(end) - 86_400_000) : end;
}
