import { useEffect, type MutableRefObject } from "react";
import { haptic, sfx } from "../../lib/sfx";
import type { Head } from "./Parts";
import { startSneak } from "./sound";

/** The tune while they sit there, giving way to a heartbeat, quicker and quicker, as one of them is about to go. */
export function useTension(on: boolean, sound: boolean, heads: MutableRefObject<Head[]>, tune = true) {
  useEffect(() => {
    if (!on) return;
    const song = sound && tune ? startSneak() : null;
    let beat = 0;
    const id = window.setInterval(() => {
      const most = Math.max(0, ...heads.current.map((h) => h.level));
      song?.level(most > 0.6 ? 0.05 : 1 - Math.max(0, most - 0.3));
      const now = performance.now();
      if (most > 0.6 && now - beat > 860 - (most - 0.6) * 1100) {
        beat = now;
        if (sound) sfx.heartbeat(0.6 + most * 0.4);
        haptic(18);
      }
    }, 80);
    return () => {
      window.clearInterval(id);
      song?.stop();
    };
  }, [on, sound, heads, tune]);
}
