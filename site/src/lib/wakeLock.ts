import { useEffect } from "react";

/** Keep the screen on while `on` (a phone held to a forehead shouldn't dim, nor one waiting for its turn). */
export function useWakeLock(on: boolean) {
  useEffect(() => {
    if (!on) return;
    type Lock = { release: () => Promise<void>; addEventListener?: (t: "release", fn: () => void) => void };
    let lock: Lock | null = null;
    let held = false;
    let gone = false;
    const nav = navigator as Navigator & { wakeLock?: { request: (t: "screen") => Promise<Lock> } };
    const take = (): Promise<void> | undefined =>
      nav.wakeLock
        ?.request("screen")
        .then((l) => {
          if (gone) return void l.release();
          lock = l;
          held = true;
          // (let go by the browser while the page is still up, a battery saver say: asked for again)
          l.addEventListener?.("release", () => {
            held = false;
            if (!gone && document.visibilityState === "visible") window.setTimeout(() => !gone && void take(), 1000);
          });
        })
        .catch(() => {});
    void take();
    const vis = () => document.visibilityState === "visible" && void take();
    // (Safari only gives it after a tap: whoever came by a link has made none yet)
    const tap = () => !held && void take();
    document.addEventListener("visibilitychange", vis);
    document.addEventListener("pointerup", tap);
    return () => {
      gone = true;
      document.removeEventListener("visibilitychange", vis);
      document.removeEventListener("pointerup", tap);
      void lock?.release().catch(() => {});
    };
  }, [on]);
}
