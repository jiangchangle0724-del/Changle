// 送货路线 (T115): what only its own page asks for (ui/Run.tsx), and what that page keeps on the phone: a door that was gone
// to where there's no signal is written down here, and sent once there is.
import type { RunPage } from "../api";
import { readRunMove, type RunMove } from "../engine/run";
import { ask, merchant } from "./api";

export const runPath = (slug: string): string => `/my/shops/${slug}/run`;
/** What's to be brought, and the round this account has on. */
export const getRun = (slug: string): Promise<RunPage> => merchant(runPath(slug));
export const setOff = (slug: string, codes: readonly string[]): Promise<RunPage> => ask(runPath(slug), { method: "POST", body: { codes }, signedIn: true });
export const moveOn = (slug: string, id: string, move: RunMove): Promise<RunPage> => ask(`${runPath(slug)}/${id}`, { method: "POST", body: move, signedIn: true });

/** A move that's still to be sent, and when it was made. */
export interface Waiting {
  move: RunMove;
  at: number;
}
const KEY = "tuan.run.";
export function waitingOf(id: string): Waiting[] {
  try {
    const had: unknown = JSON.parse(localStorage.getItem(KEY + id) ?? "[]");
    return Array.isArray(had)
      ? had.flatMap((one: { move?: unknown; at?: unknown } | null) => {
          const move = readRunMove(one?.move);
          return move && typeof one?.at === "number" ? [{ move, at: one.at }] : [];
        })
      : [];
  } catch {
    return [];
  }
}
/** …kept as they now are, one round's at a time: an earlier one's are nobody's any more. */
export function keepWaiting(id: string, list: readonly Waiting[]): void {
  try {
    for (const key of Object.keys(localStorage)) if (key.startsWith(KEY) && key !== KEY + id) localStorage.removeItem(key);
    if (list.length) localStorage.setItem(KEY + id, JSON.stringify(list));
    else localStorage.removeItem(KEY + id);
  } catch {
    // (no room, or none allowed: it's kept for as long as the page is open)
  }
}
