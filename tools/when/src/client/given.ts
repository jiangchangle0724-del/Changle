// The gathering as the server wrote it into its page (src/server/worker.ts, page): the page is whole
// the moment its script runs, for a friend who just opened the link too, instead of asking first
// (2026-12-22). It asks all the same, and takes what's newer. What the server can't know as it
// writes a page is whose phone opens it (a phone's key is never part of an address): what this
// phone is to the gathering, it remembers itself.
import type { EventState } from "../engine/types";
import { GIVEN, type Snapshot } from "../room/protocol";
import { recents, storedKey } from "./api";

/** The gathering this page was opened with, as this phone sees it. Null when it has to ask: it wasn't written into the page, or this phone has been here before and doesn't know what as. */
export function given(code: string): Snapshot | null {
  let state: EventState | null = null;
  try {
    state = JSON.parse(document.getElementById(GIVEN)?.textContent ?? "null") as EventState | null;
  } catch {
    // cut short on the way
  }
  if (state?.code !== code) return null;
  const was = recents().find((r) => r.code === code);
  const me = was?.me ?? null;
  // (kept before `me` and `seat` were, or a key with nothing kept beside it)
  if (was ? !me && was.seat !== false : storedKey(code)) return null;
  // its row is gone: the host took it out, or another of this person's phones has it now
  if (me && !state.people.some((p) => p.id === me)) return null;
  return { state, host: was?.mine ?? false, me, here: { at: 0, ids: [], others: 0, host: false } };
}
