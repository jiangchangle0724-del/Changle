import { useEffect, useSyncExternalStore, type ReactNode } from "react";

/**
 * A game that shows the drinking itself, on the whole screen behind the stamp's words, says so here
 * (七八九: the phone is the glass): for which penalty, and the button that stands in for 我喝了 on the
 * phone of whoever drinks. The stamp itself stays the one every game has (Overlays.tsx, and tv/penalty.tsx
 * on the big screen), and stays up for as long as the game says so here.
 */
export type OwnStamp = { pen: string; button?: ReactNode };

let now: OwnStamp | null = null;
const seen = new Set<() => void>();
const tell = (next: OwnStamp | null) => {
  now = next;
  for (const f of seen) f();
};

/** In the game: `stamp` is its own while it is drawn, null when there is none. */
export function useOwnStamp(stamp: OwnStamp | null) {
  useEffect(() => {
    tell(stamp);
  });
  useEffect(() => () => tell(null), []);
}

/** In the stamp: what the game shows itself for this penalty, if it does. */
export function useStampOf(pen: string | undefined) {
  const own = useSyncExternalStore(
    (f) => {
      seen.add(f);
      return () => void seen.delete(f);
    },
    () => now,
  );
  return own && own.pen === pen ? own : null;
}
