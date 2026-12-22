import type { RoomEvent } from "../shared/protocol";

/**
 * 叫人: somebody at the table has the invitation open on their phone, so somebody is on their way in. What the big
 * screen has heard about it, and what it shows for that (TvCome.tsx): the code, held up big, until every phone has
 * closed it again; and for a moment whoever has just sat down.
 */
export type Coming = {
  calls: { pid: string; at: number }[];
  /** whoever asked last */
  last: string;
  /** the code stays up until then, though the phone has closed it: whoever is coming may still be getting their camera out */
  until: number;
  came: { pid: string; at: number } | null;
};
export const NOBODY: Coming = { calls: [], last: "", until: 0, came: null };

export const LEAST_MS = 7000;
/** a phone that never says it has closed it: its line dropped, or it was put away */
export const LONGEST_MS = 120000;
export const WELCOME_MS = 3000;

const fresh = (s: Coming, now: number) => s.calls.filter((c) => now - c.at < LONGEST_MS);

export function heard(s: Coming, e: RoomEvent, now: number): Coming {
  if (e.k === "call") {
    const calls = fresh(s, now).filter((c) => c.pid !== e.pid);
    return e.on ? { ...s, calls: [...calls, { pid: e.pid, at: now }], last: e.pid, until: now + LEAST_MS } : { ...s, calls };
  }
  if (e.k === "left") return { ...s, calls: s.calls.filter((c) => c.pid !== e.pid) };
  // (somebody sat down: nobody else has to be waited for, unless a phone is still asking)
  if (e.k === "join" && shown(s, now)) return { ...s, came: { pid: e.pid, at: now }, until: 0 };
  return s;
}

/** What is up now: whose call it is (the last to ask), or who has just come; null, nothing. */
export function shown(s: Coming, now: number): { by: string } | { came: string } | null {
  if (s.came && now - s.came.at < WELCOME_MS) return { came: s.came.pid };
  const calls = fresh(s, now);
  if (calls.length) return { by: calls[calls.length - 1].pid };
  return now < s.until ? { by: s.last } : null;
}

/** When to look again, in milliseconds; null: not until the next event. */
export function lookAgain(s: Coming, now: number): number | null {
  const times = [s.until, s.came ? s.came.at + WELCOME_MS : 0, ...s.calls.map((c) => c.at + LONGEST_MS)].filter((t) => t > now);
  return times.length ? Math.min(...times) - now : null;
}
