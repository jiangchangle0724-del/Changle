// Sharing one event. Its own page is /go/e/<slug> (src/page.ts, renderEventPage): what a shared link
// opens, with the card as the day's list shows it and the link's preview in a chat app. Its calendar
// file is /go/e/<slug>.ics, and the saved list's (想去) is /go/e/<slug>,<slug>,….ics: a phone opens it
// in its calendar app, which offers to add the events.
import { toIcs } from "./ics";
import type { Lang } from "./labels";
import type { Published } from "./types";

/**
 * An event's short name for its own page: FNV-1a of its id (32 bits) in base 36, at most 7 letters
 * and digits, the same every day the event is listed. The page's script works it out the same way
 * for the saved list's calendar (SLUG_JS; tests/share.test.ts checks that the two agree).
 */
export function slugOf(id: string): string {
  let h = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) {
    h ^= id.charCodeAt(i);
    h = Math.imul(h, 0x01000193);
  }
  return (h >>> 0).toString(36);
}

/** slugOf, as the page's script has it. */
export const SLUG_JS = "function slug(id){var h=2166136261;for(var i=0;i<id.length;i++){h^=id.charCodeAt(i);h=Math.imul(h,16777619)}return(h>>>0).toString(36)}";

/** An event's own page. */
export const EVENT_PATH = /^\/go\/e\/([0-9a-z]{1,7})$/;
/** A saved list as a page (src/page.ts renderPlan): up to 30 events. */
export const PLAN_PATH = /^\/go\/s\/([0-9a-z]{1,7}(?:,[0-9a-z]{1,7}){0,29})$/;
/** The calendar file of one event, or of up to 50 (the saved list's). */
export const CALENDAR_PATH = /^\/go\/e\/([0-9a-z]{1,7}(?:,[0-9a-z]{1,7}){0,49})\.ics$/;

/**
 * The listed events with these slugs as a calendar file, the Chinese names first on the Chinese page
 * (null when none of them is listed any more: over, or changed at the source). One event's file is
 * named by the event, the saved list's "玩什么 · 想去".
 */
export function calendarOf(pub: Published | null, slugs: string[], lang: Lang, now: Date): string | null {
  const wanted = new Set(slugs);
  const events = (pub?.events ?? []).filter((e) => wanted.has(slugOf(e.id)));
  if (!events.length) return null;
  const zh = lang === "zh";
  const name = events.length === 1 ? (zh && events[0].titleZh ? events[0].titleZh : events[0].title) : zh ? "玩什么 · 想去" : "What's On · Saved";
  return toIcs(events, { name, now, zh });
}
