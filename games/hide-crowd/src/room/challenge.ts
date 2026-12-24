// 今日一关 sent on to a friend, who plays the same day's level and tries to be quicker. All of it is in the link,
// nothing is kept anywhere (as in 猜歌名, site/src/party/tune/challenge.ts):
//
//   changle.ca/hide/today?c=<base64url of "1|day|tenths of a second|stars|name|check">
//
// The page reads it (client/today.ts), and so does the Worker, for the words a chat shows with the link.
import { dayOf, FIRST_DAY } from "./daily";

export interface Challenge {
  day: number;
  ms: number;
  /** a bit each */
  stars: number;
  name: string;
}
const NAME_MAX = 12;
/** good for this many days after its own */
const GOOD_DAYS = 7;

const packed = (text: string): string => {
  let bytes = "";
  for (const byte of new TextEncoder().encode(text)) bytes += String.fromCharCode(byte);
  return btoa(bytes).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
};
const unpacked = (code: string): string => new TextDecoder("utf-8", { fatal: true }).decode(Uint8Array.from(atob(code.replace(/-/g, "+").replace(/_/g, "/")), (char) => char.charCodeAt(0)));
/** a hash of the rest, so a link cut short or mistyped reads as none */
const check = (text: string): string => {
  let h = 0x811c9dc5;
  for (let index = 0; index < text.length; index++) h = Math.imul(h ^ text.charCodeAt(index), 0x01000193) >>> 0;
  return (h % 46_656).toString(36).padStart(3, "0");
};
const cleanName = (name: string): string => [...name.replace(/[|\p{C}]/gu, "").trim()].slice(0, NAME_MAX).join("");

export function challengeCode({ day, ms, stars, name }: Challenge): string {
  const said = ["1", day, Math.floor(ms / 100), stars, cleanName(name)].join("|");
  return packed(`${said}|${check(said)}`);
}

/** The challenge in a link: null when it isn't one, or it's from the future or too long ago. */
export function readChallenge(code: string | null, now: number): Challenge | null {
  if (!code || code.length > 200 || !/^[\w-]+$/.test(code)) return null;
  let parts: string[];
  try {
    parts = unpacked(code).split("|");
  } catch {
    return null;
  }
  const [version, day, tenths, stars, name, sum] = parts;
  if (parts.length !== 6 || version !== "1" || sum !== check(parts.slice(0, 5).join("|")) || ![day, tenths, stars].every((value) => /^\d{1,6}$/.test(value))) return null;
  const today = dayOf(now);
  if (Number(day) > today || Number(day) < Math.max(FIRST_DAY, today - GOOD_DAYS) || !Number(tenths) || Number(stars) > 7) return null;
  return { day: Number(day), ms: Number(tenths) * 100, stars: Number(stars), name: cleanName(name) };
}

/** A time as it's said: 41.3 (cut, not rounded: 41.36 isn't yet 41.4). */
export const seconds = (ms: number): string => (Math.floor(ms / 100) / 10).toFixed(1);
