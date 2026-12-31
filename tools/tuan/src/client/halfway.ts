// 写到一半的 (T197): what somebody is writing, a message, a review, what checkout asks, an order a shop writes down, is kept
// on this phone as it's typed. A call, a stray tap beside the sheet, a page WeChat put away or one that had to be opened
// again (again.ts) loses none of it: opened again, the box has it. Sent, it's gone; left for two days, it goes by itself.
// It never leaves the phone. What a shop writes of somebody else (their name, their number) is this tab's alone (`tab`).
import { useState } from "preact/hooks";

const KEY = "tuan.halfway";
const LASTS = 2 * 86_400_000;
const MOST = 12;
type Left = [what: string, at: number, now: unknown];

function all(tab: boolean): Left[] {
  try {
    const kept: unknown = JSON.parse((tab ? sessionStorage : localStorage).getItem(KEY) ?? "[]");
    return Array.isArray(kept) ? kept.filter((one) => Array.isArray(one) && one[1] > Date.now() - LASTS) : [];
  } catch {
    return []; // (nothing's kept here: it lasts as long as the box is open)
  }
}
/** What was being written there, or null. */
export const halfway = <T>(what: string, tab = false): T | null => (all(tab).find(([one]) => one === what)?.[2] as T | undefined) ?? null;
/** `now`: as it is now; null: it's been sent, or thrown away. */
export function leave(what: string, now: unknown, tab = false): void {
  const rest = all(tab).filter(([one]) => one !== what);
  try {
    (tab ? sessionStorage : localStorage).setItem(KEY, JSON.stringify(now === null ? rest : [...rest.slice(1 - MOST), [what, Date.now(), now]]));
  } catch {
    // (as above)
  }
}
/** A box, or a few that are sent together, with what was being written in it: as it is, changing it, and done with it. As it was at `first`, there's nothing to keep. */
export function useHalfway<T>(what: string, first: T): [T, (now: T) => void, () => void] {
  const [now, setNow] = useState<T>(() => halfway<T>(what) ?? first);
  return [
    now,
    (next) => {
      setNow(next);
      leave(what, JSON.stringify(next) === JSON.stringify(first) ? null : next);
    },
    () => leave(what, null),
  ];
}
