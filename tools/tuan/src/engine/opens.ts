// 定时开团 (Steve's "继续", 2026-12-10). A group buy can be put up ahead of when it takes orders: its
// page, its shop's and the tool's home show it as 即将开团 with the goods and prices to look at,
// nothing can be ordered, and at its time it opens by itself (nothing runs then: every reading works
// the state out from the clock). A buyer taps 开团提醒我 and their phone is told when it opens
// (src/server/push.ts remindOpens), or puts the time in their calendar (opensIcs). Pure rules.
import type { Offer } from "./types";

/** The timer runs every ten minutes: the phones that asked are told at the run nearest the opening, so at most this long before it. */
export const OPENS_EARLY_MS = 5 * 60_000;
/** Group buys one phone asks to be told the opening of, at most; and phones one group buy is asked by (anyone may ask: past this, an ask keeps nothing). */
export const OPENS_PER_PHONE = 30;
export const OPENS_PER_OFFER = 2000;
/** Phones told of one opening in one run of the timer; the rest hear at the next (each request may make only so many of its own). */
export const OPENS_PHONES_PER_RUN = 30;

/** Put up and still to open: its time is ahead, and it hasn't been closed first (by hand, or by its own closing time). */
export const isSoon = (offer: Pick<Offer, "status" | "closesAt" | "opensAt">, now: number): boolean => offer.status === "open" && offer.opensAt != null && now < offer.opensAt && now < offer.closesAt;

/** Its opening time while that's still ahead, for the pages that show it; null once it has come (or there never was one). */
export const opensAhead = (offer: Pick<Offer, "opensAt">, now: number): number | null => (offer.opensAt != null && now < offer.opensAt ? offer.opensAt : null);

/** A new group buy's opening time: the one sent while it's ahead; one already past means now, which is none. */
export const opensForNew = (sent: number | null, now: number): number | null => (sent !== null && sent > now ? sent : null);

/**
 * The opening time a change leaves. While the group buy is still to open (or a draft) it's as sent:
 * another time ahead, or none. Taking it off one that was up as 即将开团 opens it now, and now is kept
 * as its time, so the phones that asked are still told. Once it has opened, the time stays as it
 * was whatever is sent: orders may be in, and taking it back would shut them out of their own.
 */
export function opensAfterEdit(was: Pick<Offer, "status" | "opensAt">, sent: number | null, now: number): number | null {
  const ahead = was.opensAt != null && now < was.opensAt;
  if (was.status !== "draft" && !ahead) return was.opensAt ?? null;
  if (sent !== null && sent > now) return sent;
  return was.status !== "draft" ? now : null;
}

// ---------- 加到日历: the opening as a calendar file (RFC 5545) ----------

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

/** What the calendar file says: the group buy, its shop, when it opens and closes, and its page. */
export interface OpensEvent {
  id: string;
  title: string;
  shop: string;
  opensAt: number;
  closesAt: number;
  url: string;
}

/**
 * The opening as one calendar event: from its time for half an hour (or until it closes, if that's
 * sooner), named for the group buy and its shop, its page as the link, and an alert five minutes
 * before. Times in UTC: the phone's calendar shows them on its own clock.
 */
export function opensIcs(event: OpensEvent, lang: "zh" | "en", now: number): string {
  const zh = lang === "zh";
  const what = zh ? `开团：${event.title}（${event.shop}）` : `Opens: ${event.title} (${event.shop})`;
  const lines = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//changle.ca//Van Finds//EN",
    "CALSCALE:GREGORIAN",
    "BEGIN:VEVENT",
    `UID:opens-${event.id}@changle.ca`,
    `DTSTAMP:${icsTime(now)}`,
    `DTSTART:${icsTime(event.opensAt)}`,
    `DTEND:${icsTime(Math.max(event.opensAt + 60_000, Math.min(event.closesAt, event.opensAt + 30 * 60_000)))}`,
    `SUMMARY:${icsText(what)}`,
    `DESCRIPTION:${icsText(zh ? `到点就能下单：${event.url}` : `Ordering opens at this time: ${event.url}`)}`,
    `URL:${event.url}`,
    "BEGIN:VALARM",
    "ACTION:DISPLAY",
    `DESCRIPTION:${icsText(what)}`,
    "TRIGGER:-PT5M",
    "END:VALARM",
    "END:VEVENT",
    "END:VCALENDAR",
  ];
  return `${lines.map(icsFold).join("\r\n")}\r\n`;
}
