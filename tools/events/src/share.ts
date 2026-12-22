// Sharing one event. Its own page is /go/e/<slug> (src/page.ts, renderEventPage): what a shared link
// opens, with the card as the day's list shows it and the link's preview in a chat app. Its calendar
// file is /go/e/<slug>.ics, and the saved list's (想去) is /go/e/<slug>,<slug>,….ics: a phone opens it
// in its calendar app, which offers to add the events.
import { toIcs } from "./ics";
import type { Lang } from "./labels";
import type { Published } from "./types";
import { slugOf } from "./view/slug";

export { slugOf };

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
