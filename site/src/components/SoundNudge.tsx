import { Volume2, VolumeX } from "lucide-react";
import { useEffect, useState, useSyncExternalStore } from "react";
import type { Lang } from "../i18n";
import { onAudioState, soundBlocked, unlockAudio } from "../lib/sfx";

/** the sound has to be stuck this long before the line comes up, and it stays this long after (ms) */
const COMES = 700;
const GOES = 400;

/**
 * Sound is on, but the browser won't play it until someone taps: a game opened on a phone that
 * hasn't been touched since, or one back from its lock screen or another app (Steve 2026-11-23:
 * a game started silent until a tap). Any tap anywhere brings it back (lib/audio/engine.ts listens
 * for one); this line says so, and its button is one.
 *
 * It never comes or goes inside a tap. The first tap on a page makes the sound, which isn't running yet for a
 * moment: the line used to come up right then, everything under it moved down, and the tap was lost (an iPhone
 * sends no click at all when something new shows up under the finger; seen in Apple's simulator, 2026-12-24).
 */
export function SoundNudge({ lang }: { lang: Lang }) {
  const blocked = useSyncExternalStore(onAudioState, soundBlocked, () => false);
  const [shown, setShown] = useState(false);
  useEffect(() => {
    const id = window.setTimeout(() => setShown(blocked), blocked ? COMES : GOES);
    return () => window.clearTimeout(id);
  }, [blocked]);
  const zh = lang === "zh";
  if (!shown) return null;
  return (
    <div className="net-banner sound-nudge" role="status">
      <VolumeX size={16} aria-hidden="true" />
      <span>{zh ? "声音还没出来：点一下屏幕就有" : "No sound yet: tap the screen"}</span>
      <button type="button" className="net-banner-btn" onClick={() => unlockAudio()}>
        <Volume2 size={14} aria-hidden="true" />
        {zh ? "打开声音" : "Sound on"}
      </button>
    </div>
  );
}
