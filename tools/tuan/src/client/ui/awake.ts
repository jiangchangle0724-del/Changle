// A screen that's looked at and seldom touched stays on, where the browser can keep it on: 店里的大屏 (Screen.tsx), and a
// driver's phone in its holder (Run.tsx).
import { useEffect } from "preact/hooks";

export function useAwake(on = true): void {
  useEffect(() => {
    if (!on) return;
    let lock: WakeLockSentinel | null = null;
    const take = () => {
      if (!document.hidden) void navigator.wakeLock?.request("screen").then((got) => (lock = got), () => undefined);
    };
    take();
    document.addEventListener("visibilitychange", take);
    return () => {
      document.removeEventListener("visibilitychange", take);
      void lock?.release().catch(() => undefined);
    };
  }, [on]);
}
