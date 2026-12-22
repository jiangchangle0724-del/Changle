/**
 * How much height a round has: nothing on a tall phone, then "less", "close", "small", "least", each on top of
 * the one before (short.css reads them off `.sf[data-room]`). A table's phones have the reactions row under the game,
 * so they get there sooner; Safari's own bars take another fifth of any iPhone.
 */
import { useSyncExternalStore } from "react";

const STEPS = { one: [740, 700, 640, 540], net: [900, 740, 740, 600] } as const;
const NAMES = ["less", "close", "small", "least"] as const;
const upTo = (height: number) => window.matchMedia(`(orientation: portrait) and (max-height: ${height}px)`);

export function useRoomSize(kind: keyof typeof STEPS): string | undefined {
  return useSyncExternalStore(
    (notify) => {
      const all = STEPS[kind].map(upTo);
      all.forEach((m) => m.addEventListener("change", notify));
      return () => all.forEach((m) => m.removeEventListener("change", notify));
    },
    () => NAMES.filter((_, i) => upTo(STEPS[kind][i]).matches).join(" ") || undefined,
  );
}
