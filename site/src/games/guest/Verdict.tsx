import { useEffect, useRef } from "react";
import { confetti } from "../../lib/confetti";
import { reduced } from "../../lib/motion";
import { haptic, sfx } from "../../lib/sfx";

/** long enough to read, and to laugh about */
const UP_MS = 2600;

/** They held out, or they didn't: over the whole screen for a moment (a tap is quicker), and back to the card. */
export function Verdict({ good, title, says, sound, onDone }: { good: boolean; title: string; says: string; sound: boolean; onDone: () => void }) {
  const paper = useRef<HTMLCanvasElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  useEffect(() => {
    if (sound && good) sfx.win();
    else if (sound) sfx.sadTrombone(0.7);
    haptic(good ? [20, 40, 60] : [160, 60, 160]);
    const ids = [window.setTimeout(() => done.current(), UP_MS)];
    if (good && !reduced()) ids.push(window.setTimeout(() => confetti(paper.current, { x: 0.5, y: 0.62, angle: -90, spread: 90, count: 90 }), 150));
    return () => ids.forEach((id) => window.clearTimeout(id));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  return (
    <button type="button" className="tg-verdict" data-good={good || undefined} onClick={() => done.current()}>
      <canvas ref={paper} aria-hidden="true" />
      <strong role="status">{title}</strong>
      <span>{says}</span>
    </button>
  );
}
