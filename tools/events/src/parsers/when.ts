// When an event is, from the words a site's own list of events gives it: "Wednesday, December 23, 9:00
// am to 12:00 pm", "Sat Jan 16 / 2027 / 7:30pm", "December 19, 2026 - December 24, 2026", "TODAY, 3:30
// pm to 5:00 pm", "Dec 3 – Jan 4", "Now playing to January 3, 2027". English only, Vancouver's wall
// clock. A date with no year is the next one (or one just past); a range runs up to its end.
import { addDays } from "../time";

export interface When {
  /** "2027-01-16T19:30", or "2027-01-16" for a day (or a run of days) with no hour. */
  start: string;
  /** The same way as `start`; null when the words give no end. */
  end: string | null;
  /** No hour given, or on over several days. */
  allDay: boolean;
}

const MONTHS = ["jan", "feb", "mar", "apr", "may", "jun", "jul", "aug", "sep", "oct", "nov", "dec"];
const MONTH = "(jan(?:uary)?|feb(?:ruary)?|mar(?:ch)?|apr(?:il)?|may|june?|july?|aug(?:ust)?|sept?(?:ember)?|oct(?:ober)?|nov(?:ember)?|dec(?:ember)?)\\b\\.?";
const YEAR = "(?:\\s*(?:,|/|\\||-)?\\s*'?(20\\d\\d)(?!\\d|:))?";
/** A day of the month, never the hour of a time ("Jan 7:30") or half of a number. */
const DAY = "(\\d{1,2})(?!\\d|:|\\.\\d)(?:st|nd|rd|th)?";
/** Month first ("December 23, 2026", "Jan 16 / 2027"), or the day first ("23 December 2026"). */
const DATE = new RegExp(`\\b${MONTH}\\s*${DAY}(?!\\s*[ap]\\.?m)${YEAR}|\\b${DAY}\\s+(?:of\\s+)?${MONTH}(?![a-z])${YEAR}`, "gi");
/** "December 4 - 31, 2026", "Jan 15–17", "January 2 & 3": the second day of the same month, after the first. */
const DAY_AFTER = new RegExp(`^\\s*(-|–|—|to|&|and)\\s*${DAY}(?!\\s*[ap]\\.?m)${YEAR}`, "i");
/** "at 7:00 pm, 9:00 pm and 11:00 pm", "1 & 3 pm": shows one after another, not from one hour to another. */
const EACH = /(?:[ap]\.?\s?m\.?|\d)\s*(?:,|&|\/|\band\b)\s*(?:and\s+)?\d{1,2}(?::\d\d)?\s*[ap]\.?\s?m\b/i;
const ISO = /\b(20\d\d)-(\d\d)-(\d\d)(?:[T ](\d\d):(\d\d))?/g;
/** "7pm", "7:30 p.m.", "7", when an hour after it says which half of the day; "19:30"; noon, midnight. */
const TIME = /\b(\d{1,2})(?:[:.](\d\d))?\s*(a\.?\s?m\b\.?|p\.?\s?m\b\.?)|\b([01]?\d|2[0-3]):([0-5]\d)\b|\b(noon|midnight)\b/gi;
/** Between two dates or hours of one event: a dash, or "to". */
const TO = /^\s*(?:-|–|—|~|to|until|till|thru|through)\s*$/i;

const two = (n: number) => String(n).padStart(2, "0");
const monthNo = (name: string) => MONTHS.indexOf(name.slice(0, 3).toLowerCase()) + 1;
const real = (y: number, m: number, d: number) => m >= 1 && m <= 12 && d >= 1 && d <= new Date(Date.UTC(y, m, 0)).getUTCDate();
const dayOf = (y: number, m: number, d: number) => `${y}-${two(m)}-${two(d)}`;

interface Found {
  at: number;
  to: number;
  month: number;
  day: number;
  year: number | null;
}

/** The dates the words name, in order. */
function dates(text: string): Found[] {
  const found: Found[] = [];
  for (const m of text.matchAll(DATE)) {
    const [month, day, year] = m[1] ? [m[1], m[2], m[3]] : [m[5], m[4], m[6]];
    const f = { at: m.index, to: m.index + m[0].length, month: monthNo(month), day: Number(day), year: year ? Number(year) : null };
    if (real(f.year ?? 2028, f.month, f.day)) found.push(f);
  }
  return found;
}

/** The hours the words give between two places in them, "HH:MM" on a 24-hour clock, in order. */
function times(text: string): string[] {
  const found: { at: number; h: number; m: number; half: string | null }[] = [];
  for (const m of text.matchAll(TIME)) {
    if (m[6]) found.push({ at: m.index, h: m[6].toLowerCase() === "noon" ? 12 : 0, m: 0, half: "24" });
    else if (m[4]) found.push({ at: m.index, h: Number(m[4]), m: Number(m[5]), half: null });
    else found.push({ at: m.index, h: Number(m[1]), m: Number(m[2] ?? 0), half: m[3][0].toLowerCase() });
  }
  // "7 - 9pm", "7:30 to 9:30 pm": the half of the day is said once, at the end
  const bare = /(?:^|[^\d:.$])(\d{1,2})(?::(\d\d))?\s*(?:-|–|—|to)\s*(\d{1,2})(?::\d\d)?\s*(a|p)\.?\s?m\b/gi;
  for (const m of text.matchAll(bare)) {
    const [h, end, half] = [Number(m[1]), Number(m[3]), m[4].toLowerCase()];
    if (h < 1 || h > 12) continue;
    // "11 - 1pm" starts in the morning; "7 - 9pm" in the evening
    const start = half === "p" && h !== 12 && h > end % 12 ? "a" : half;
    const at = m.index + m[0].indexOf(m[1]);
    const same = found.find((f) => Math.abs(f.at - at) <= 1);
    if (same) same.half = start;
    else found.push({ at, h, m: Number(m[2] ?? 0), half: start });
  }
  return found
    .sort((a, b) => a.at - b.at)
    .flatMap((f) => {
      if (f.half === "a" || f.half === "p") {
        if (f.h < 1 || f.h > 12 || f.m > 59) return [];
        return [`${two((f.h % 12) + (f.half === "p" ? 12 : 0))}:${two(f.m)}`];
      }
      return f.h <= 23 && f.m <= 59 ? [`${two(f.h)}:${two(f.m)}`] : [];
    });
}

/** The year of a date that gives none: the next one from two months before `today` on. */
function yearOf(f: { month: number; day: number; year: number | null }, today: string): number {
  if (f.year) return f.year;
  const y = Number(today.slice(0, 4));
  const since = addDays(today, -60);
  for (const c of [y - 1, y, y + 1]) if (real(c, f.month, f.day) && dayOf(c, f.month, f.day) >= since) return c;
  return y + 1;
}

/**
 * When the words say an event is, `today` being the day they were read ("2026-12-23"); null when they
 * name no day. One day with an hour: from it, to the last hour given (past midnight, the day after).
 * Two days joined by a dash or "to", or "until January 3": on over those days, no hours.
 */
export function readWhen(words: string, today: string): When | null {
  const text = words.replace(/&nbsp;|\u00a0|\s+/g, " ").replace(/&(?:ndash|mdash|#8211|#8212|#x2013);/gi, "–").trim();
  const iso = [...text.matchAll(ISO)].filter((m) => real(+m[1], +m[2], +m[3]));
  if (iso.length) {
    const at = (m: RegExpMatchArray) => `${m[1]}-${m[2]}-${m[3]}${m[4] ? `T${m[4]}:${m[5]}` : ""}`;
    const [start, last] = [at(iso[0]), at(iso[iso.length - 1])];
    const end = iso.length > 1 && last > start && last.length === start.length ? last : null;
    // over several days (a month of lights, 5:30 pm to 7:30 am), it's on over those days, no hours;
    // one night into the next morning is one night
    if (end && end.slice(0, 10) > (end.slice(11) <= "08:00" ? addDays(start.slice(0, 10), 1) : start.slice(0, 10))) return { start: start.slice(0, 10), end: end.slice(0, 10), allDay: true };
    // the day in figures, its hours in words ("2026-12-31 5:00 PM - 8:00 PM")
    if (start.length === 10 && !end) return hours(start, text.replace(ISO, " "));
    return { start, end, allDay: start.length === 10 };
  }

  const found = dates(text);
  const named = /\b(today|tonight|tomorrow)\b/i.exec(text);
  if (!found.length) {
    if (!named) return null;
    return hours(named[1].toLowerCase() === "tomorrow" ? addDays(today, 1) : today, text.slice(named.index));
  }

  const first = found[0];
  const more = DAY_AFTER.exec(text.slice(first.to));
  // "Nov 27 - 26": a year of days, its last month not said because it's the first one's (the City of
  // Burnaby's year-long exhibition); the one that's on now
  if (more && !first.year && !more[3] && /^(-|–|—|to)$/i.test(more[1]) && Number(more[2]) === first.day - 1) {
    const now = Number(today.slice(0, 4));
    const y = dayOf(now, first.month, first.day) <= today ? now : now - 1;
    return { start: dayOf(y, first.month, first.day), end: dayOf(y + 1, first.month, Number(more[2])), allDay: true };
  }
  if (more && !first.year && Number(more[2]) > first.day) {
    const last = { month: first.month, day: Number(more[2]), year: more[3] ? Number(more[3]) : null };
    const y = yearOf(last, today);
    if (real(y, last.month, last.day)) {
      const [start, end] = [dayOf(y, first.month, first.day), dayOf(y, last.month, last.day)];
      const after = text.slice(first.to + more[0].length);
      // "February 18 & 25": two evenings, not eight days; the first of them
      if (/^(&|and)$/i.test(more[1]) && last.day > first.day + 1) return hours(start, after);
      // "December 24 - 25, 8:00PM - 12:00AM": one night, past midnight
      const [from, until] = times(after);
      if (from && until && until <= "08:00" && end === addDays(start, 1)) return { start: `${start}T${from}`, end: `${end}T${until}`, allDay: false };
      return { start, end, allDay: true };
    }
  }
  // "Dec 3 – Jan 4", "December 19, 2026 - December 24, 2026", "Thu Dec 3, 7pm – Sun Dec 6": two dates
  // with nothing but a dash, a weekday and an hour between them
  const second = found[1];
  if (second) {
    const between = text.slice(first.to, second.at).replace(/\b(mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?/gi, " ").replace(TIME, " ").replace(/[\s,@|]+/g, " ");
    if (TO.test(between)) {
      const ey = yearOf(second, today);
      const end = dayOf(ey, second.month, second.day);
      const sy = first.year ?? (dayOf(ey, first.month, first.day) <= end ? ey : ey - 1);
      const start = dayOf(sy, first.month, first.day);
      if (start === end) return hours(start, text.slice(first.to));
      if (start < end) {
        // one night into the next morning ("Dec 26, 10:30 PM – Dec 27, 2:00 AM") is one night
        const [t1] = times(text.slice(first.to, second.at));
        const [t2] = times(text.slice(second.to));
        if (t1 && t2 && end === addDays(start, 1) && t2 <= "08:00") return { start: `${start}T${t1}`, end: `${end}T${t2}`, allDay: false };
        return { start, end, allDay: true };
      }
    }
  }
  const day = dayOf(yearOf(first, today), first.month, first.day);
  // "until January 3", "Now playing to January 3, 2027": on from today
  if (/\b(until|till|through|thru|to|ends?|closes?)\s*(?:(?:mon|tue|wed|thu|fri|sat|sun)[a-z]*\.?,?\s*)?$/i.test(text.slice(0, first.at)) && day >= today)
    return day === today ? { start: today, end: null, allDay: true } : { start: today, end: day, allDay: true };
  return hours(day, `${text.slice(first.to)} ${text.slice(0, first.at)}`);
}

/** One day, with the hours the words around it give. */
function hours(day: string, text: string): When {
  const t = times(text);
  if (!t.length) return { start: day, end: null, allDay: true };
  const start = `${day}T${t[0]}`;
  if (!t[1] || t[1] === t[0] || EACH.test(text)) return { start, end: null, allDay: false };
  return { start, end: t[1] > t[0] ? `${day}T${t[1]}` : `${addDays(day, 1)}T${t[1]}`, allDay: false };
}
