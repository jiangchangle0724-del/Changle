import { AnimatePresence, motion } from "motion/react";
import { useEffect, useRef, useState } from "react";
import { art } from "../lib/art";
import { haptic, sfx } from "../lib/sfx";
import "./PromptDecks.css";

/** Each beat, and the last word held a little longer (game choreography, not a token). */
const COUNT_BEAT = 620;
const COUNT_GO = 760;

/**
 * 数到三: the glove counts it down for the whole table, and on the last beat everyone drinks (or
 * points) at once, so nobody can wait to see the others first. A tap anywhere skips it.
 */
export function Countdown({ go, toy, sound, still, onDone }: { go: string; toy: string; sound: boolean; still: boolean; onDone: () => void }) {
  const [beat, setBeat] = useState(3);
  const done = useRef(onDone);
  done.current = onDone;
  const finished = useRef(false);
  const finish = () => {
    if (finished.current) return;
    finished.current = true;
    done.current();
  };
  useEffect(() => {
    if (beat < 0) return finish();
    if (sound) {
      if (beat > 0) sfx.countdown(beat);
      else sfx.gong("small");
    }
    haptic(beat > 0 ? 12 : 40);
    const t = window.setTimeout(() => setBeat((b) => b - 1), beat > 0 ? COUNT_BEAT : COUNT_GO);
    return () => window.clearTimeout(t);
    // finish only reads refs
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [beat, sound]);
  return (
    <motion.button type="button" className="pd-count" onClick={finish} initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }} transition={{ duration: 0.15 }}>
      <span className="ui-visually-hidden">{go}</span>
      <AnimatePresence initial={false}>
        {beat >= 0 && (
          <motion.span
            key={beat}
            className={`pd-count-beat${beat === 0 ? " is-go" : ""}`}
            aria-hidden="true"
            initial={still ? { opacity: 0 } : { opacity: 0, scale: 0.5, rotate: beat % 2 ? 14 : -14, y: 60 }}
            animate={{ opacity: 1, scale: 1, rotate: 0, y: 0 }}
            exit={still ? { opacity: 0 } : { opacity: 0, scale: 1.35, transition: { duration: 0.16 } }}
            transition={{ type: "spring", stiffness: 560, damping: 24 }}
          >
            <img src={art("hero", beat > 0 ? `count-${beat}` : toy)} alt="" width={640} height={640} draggable={false} />
            <b>{beat > 0 ? beat : go}</b>
          </motion.span>
        )}
      </AnimatePresence>
    </motion.button>
  );
}
