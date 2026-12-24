import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { gsap, reduced } from "../../../lib/anim";
import { haptic } from "../../../lib/sfx";
import { prop } from "../../../ui/props";
import { play } from "../sounds";
import "./night.css";

/** ms from one beat to the next */
const BEAT = 760;
/** how long the hands stay up after 指 */
const HOLD = 1150;
const HANDS = 8;

/**
 * 三、二、一，指！ Over the whole screen, loud enough to play with nobody looking at it: a glove with
 * three fingers, two, one, and then gloves flying out of the middle at everyone round the table.
 */
export function Count({ zh, onBeat, onDone }: { zh: boolean; /** three, two, one; 0 is 指 */ onBeat?: (n: number) => void; onDone: () => void }) {
  const [n, setN] = useState(3);
  const box = useRef<HTMLDivElement>(null);
  const done = useRef(onDone);
  done.current = onDone;
  const beat = useRef(onBeat);
  beat.current = onBeat;

  useEffect(() => {
    beat.current?.(n);
    if (n > 0) {
      play(n === 3 ? "three" : n === 2 ? "two" : "one");
      haptic(28);
    } else {
      play("point");
      haptic([90, 40, 160]);
    }
    const t = window.setTimeout(() => (n > 0 ? setN(n - 1) : done.current()), n > 0 ? BEAT : HOLD);
    return () => window.clearTimeout(t);
  }, [n]);

  useLayoutEffect(() => {
    const el = box.current;
    if (!el || reduced()) return;
    const q = gsap.utils.selector(el);
    const tl = gsap.timeline();
    if (n > 0) {
      tl.fromTo(q(".aw-count-glow"), { opacity: 0.9, scale: 0.7 }, { opacity: 0.35, scale: 1.15, duration: 0.7, ease: "power2.out" }, 0)
        .fromTo(q(".aw-count-hand"), { scale: 2.1, rotate: -14, opacity: 0 }, { scale: 1, rotate: 0, opacity: 1, duration: 0.26, ease: "back.out(1.9)" }, 0)
        .to(q(".aw-count-hand"), { scale: 0.94, duration: 0.4, ease: "power1.out" }, 0.3);
    } else {
      tl.fromTo(q(".aw-count-flash"), { opacity: 1 }, { opacity: 0, duration: 0.5, ease: "power2.out" }, 0)
        .fromTo(q(".aw-count-ray"), { "--go": 0, scale: 0.3 }, { "--go": 1, scale: 1, duration: 0.42, ease: "back.out(1.7)", stagger: 0.012 }, 0)
        .fromTo(q(".aw-count-word"), { scale: 2.6, rotate: -9, opacity: 0 }, { scale: 1, rotate: -4, opacity: 1, duration: 0.3, ease: "back.out(2)" }, 0.02)
        .fromTo(el, { x: -9 }, { x: 0, duration: 0.5, ease: "elastic.out(1.6, 0.2)" }, 0.02);
    }
    return () => {
      tl.kill();
    };
  }, [n]);

  return createPortal(
    <div className="aw-count" data-n={n} ref={box} role="status" aria-live="assertive">
      {n > 0 ? (
        <>
          <i className="aw-count-glow" aria-hidden="true" />
          <img key={n} className="aw-count-hand" src={prop(`hand-${n}`)} alt={String(n)} draggable={false} />
        </>
      ) : (
        <>
          {Array.from({ length: HANDS }, (_, i) => (
            <span key={i} className="aw-count-ray" style={{ rotate: `${(360 / HANDS) * i + 22.5}deg` }} aria-hidden="true">
              <img src={prop("hand-1")} alt="" draggable={false} />
            </span>
          ))}
          <strong className={`aw-count-word ${zh ? "zh-display" : "en-display"}`}>{zh ? "指！" : "Point!"}</strong>
          <i className="aw-count-flash" aria-hidden="true" />
        </>
      )}
    </div>,
    document.body,
  );
}
