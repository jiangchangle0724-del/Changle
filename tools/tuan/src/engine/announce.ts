// 店铺公告 (Steve's "继续", 2026-12-10), as a shop's announcement bar: a line or two its people hang
// at the top of the shop's page and of its group buys' ("本周六休息", "车厘子到了"), until the end of
// a day they pick (Vancouver's), or until they take it down. Pure rules; the server keeps it with
// the shop (src/server/store.ts).
import { cleanLines } from "./text";
import { vancouverDay } from "./time";

export const ANNOUNCE_MAX = 120;
/** The furthest day a notice may be hung until, counted from today. */
export const ANNOUNCE_DAYS_MAX = 366;
const DAY_RE = /^\d{4}-\d{2}-\d{2}$/;

export interface Announcement {
  text: string;
  /** its last day, Vancouver's ("2026-12-13"); null: until it's taken down */
  until: string | null;
}

/** A day that is one ("2026-02-30" isn't). */
const realDay = (day: string): boolean => DAY_RE.test(day) && !Number.isNaN(Date.parse(`${day}T00:00:00Z`)) && new Date(`${day}T00:00:00Z`).toISOString().slice(0, 10) === day;

/**
 * A notice as the merchant's page sends it: null for none (taken down), "bad" for one that doesn't
 * hold: it says something (120 characters at most, lines kept), and its last day, if it has one, is
 * a day from today to a year on.
 */
export function readAnnouncement(input: unknown, now: number): Announcement | null | "bad" {
  if (input === null || input === undefined || input === "") return null;
  if (typeof input !== "object" || Array.isArray(input)) return "bad";
  const raw = input as Record<string, unknown>;
  const text = cleanLines(raw.text, ANNOUNCE_MAX);
  if (!text) return "bad";
  const until = raw.until ?? null;
  if (until === null || until === "") return { text, until: null };
  if (typeof until !== "string" || !realDay(until) || until < vancouverDay(now) || until > vancouverDay(now + ANNOUNCE_DAYS_MAX * 86_400_000)) return "bad";
  return { text, until };
}

/** A notice as the database keeps it (JSON, "" for none): what it says and its last day, whenever that was. */
export function announcementIn(kept: unknown): Announcement | null {
  if (typeof kept !== "string" || !kept) return null;
  try {
    const raw = JSON.parse(kept) as Record<string, unknown> | null;
    const text = cleanLines(raw?.text, ANNOUNCE_MAX);
    if (!text) return null;
    return { text, until: typeof raw?.until === "string" && realDay(raw.until) ? raw.until : null };
  } catch {
    return null;
  }
}

/** The notice as it hangs now, or null: none, or one whose last day is behind us. */
export const announcedNow = (notice: Announcement | null | undefined, now: number): Announcement | null => (notice && (notice.until === null || vancouverDay(now) <= notice.until) ? notice : null);
