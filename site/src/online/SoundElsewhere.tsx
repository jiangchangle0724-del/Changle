import { useMemo, type ReactNode } from "react";
import { StoreContext, useStore } from "../store";

/** Everything inside is on a phone whose table has its sound on the big screen (oneSound.ts): whatever asks whether to make one is told no. */
export function SoundElsewhere({ on, children }: { on: boolean; children: ReactNode }) {
  const store = useStore();
  const value = useMemo(() => (on ? { ...store, sound: false, tvSound: true } : store), [store, on]);
  return <StoreContext.Provider value={value}>{children}</StoreContext.Provider>;
}
