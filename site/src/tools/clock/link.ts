/** A time to share: /tools/clock?t=20261223T0000Z&c=vancouver,china, and back. */
import { CITY_BY_ID } from "../tz";

const two = (n: number) => String(n).padStart(2, "0");
export const stamp = (ms: number) => {
  const d = new Date(ms);
  return `${d.getUTCFullYear()}${two(d.getUTCMonth() + 1)}${two(d.getUTCDate())}T${two(d.getUTCHours())}${two(d.getUTCMinutes())}Z`;
};
export function readStamp(s: string | null): number | null {
  const m = /^(\d{4})(\d\d)(\d\d)T(\d\d)(\d\d)Z$/.exec(s ?? "");
  if (!m) return null;
  const [y, mo, d, h, mi] = m.slice(1).map(Number);
  const ms = Date.UTC(y, mo - 1, d, h, mi);
  // (only a real date and time: 20261340T9999Z is neither)
  return stamp(ms) === s ? ms : null;
}

/** The most cities a link carries, and the list shows. */
export const MAX_CITIES = 12;

export function clockLink(ms: number | null, ids: string[], from: string, origin = "https://changle.ca") {
  const q = [ms === null ? "" : `t=${stamp(ms)}`, `c=${ids.slice(0, MAX_CITIES).join(",")}`, `from=${from}`].filter(Boolean);
  return `${origin}/tools/clock?${q.join("&")}`;
}

/**
 * The same cities and the day of a time, for 约时间 (changle.ca/when) to ask everyone which day suits a
 * video call: it asks about the hours when they are all awake, and shows each of them their own time
 * (tools/when/src/client/ui/Home.tsx reads it).
 */
export const callLink = (ms: number, ids: string[]) => `/when/?c=${ids.slice(0, MAX_CITIES).join(",")}&t=${stamp(ms)}`;

/**
 * What a link asks for: a time (or none), and its cities (none when it names nothing we know). `set`:
 * it's from 约时间's ticket ("&s=1"), and the time is the one everybody settled on.
 */
export function readLink(search: string): { at: number | null; ids: string[]; set: boolean } {
  const q = new URLSearchParams(search);
  const ids = [...new Set((q.get("c") ?? "").split(","))].filter((id) => Object.prototype.hasOwnProperty.call(CITY_BY_ID, id)).slice(0, MAX_CITIES);
  return { at: readStamp(q.get("t")), ids, set: q.get("s") === "1" };
}
