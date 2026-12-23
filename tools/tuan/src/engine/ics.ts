// 加到日历: one event as a calendar file (RFC 5545), for a group buy's opening (opens.ts), a booking (booking.ts) and
// something to be picked up (below). Nothing in one says whose it is. Times in UTC: the phone's calendar shows them on
// its own clock; a whole day (`day`) is that day wherever the phone is.

export const icsText = (text: string): string => text.replace(/\\/g, "\\\\").replace(/([;,])/g, "\\$1").replace(/\r?\n/g, "\\n");
export const icsTime = (ms: number): string => new Date(ms).toISOString().replace(/[-:]/g, "").replace(/\.\d{3}Z$/, "Z");
const utf8 = new TextEncoder();
/** One line, folded where it would run past 75 bytes (each next piece starts with a space), never inside a character. */
export function icsFold(line: string): string {
  const out: string[] = [];
  let piece = "";
  let bytes = 0;
  for (const char of line) {
    const size = utf8.encode(char).length;
    // (a piece after the first carries its leading space: 74 bytes of its own)
    if (bytes + size > (out.length ? 74 : 75)) {
      out.push(piece);
      piece = "";
      bytes = 0;
    }
    piece += char;
    bytes += size;
  }
  out.push(piece);
  return out.join("\r\n ");
}

export interface IcsEvent {
  uid: string;
  title: string;
  /** from and to; or the day it's on, all of it ("2026-12-30") */
  when: { at: number; end: number } | { day: string };
  /** where, as it's written: a map reads it ("": not said) */
  place?: string;
  about: string;
  url: string;
  /** the alert: minutes before it starts (for a whole day, after midnight) */
  alert: number;
}

const dayAfter = (day: string): string => new Date(Date.parse(`${day}T12:00:00Z`) + 86_400_000).toISOString().slice(0, 10);

export function icsOf({ uid, title, when, place = "", about, url, alert }: IcsEvent, now: number): string {
  const plain = (day: string) => day.replaceAll("-", "");
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//changle.ca//Van Finds//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:${uid}@changle.ca`,
    `DTSTAMP:${icsTime(now)}`,
    ...("day" in when ? [`DTSTART;VALUE=DATE:${plain(when.day)}`, `DTEND;VALUE=DATE:${plain(dayAfter(when.day))}`] : [`DTSTART:${icsTime(when.at)}`, `DTEND:${icsTime(when.end)}`]),
    `SUMMARY:${icsText(title)}`,
    ...(place ? [`LOCATION:${icsText(place)}`] : []),
    `DESCRIPTION:${icsText(about)}`,
    `URL:${url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(title)}`,
    `TRIGGER:${"day" in when ? "" : "-"}PT${alert}M`,
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(icsFold).join("\r\n")}\r\n`;
}

/** 取货 (T110): an order with a booked time, or something made for a day, on the calendar of whoever's to get it; its code is under 我的. */
export function pickupIcs({ slug, shop, how, when, place, url }: { slug: string; shop: string; how: "pickup" | "delivery"; when: IcsEvent["when"]; place: string; url: string }, lang: "zh" | "en", now: number): string {
  const zh = lang === "zh";
  return icsOf(
    {
      uid: `pickup-${slug}-${"day" in when ? when.day : `${when.at}-${when.end}`}`,
      title: `${how === "delivery" ? (zh ? "收货" : "Delivery") : zh ? "取货" : "Pick up"} · ${shop}`,
      when,
      place: how === "delivery" ? "" : place,
      about: zh ? `取货码在「我的」里：${url}` : `Your pickup code is under Me: ${url}`,
      url,
      // (an hour before; a whole day's, at nine that morning)
      alert: "day" in when ? 9 * 60 : 60,
    },
    now,
  );
}
