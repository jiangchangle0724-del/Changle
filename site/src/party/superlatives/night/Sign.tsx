import { useLayoutEffect, useRef, useState, type ReactNode, type RefObject } from "react";
import { gsap, reduced } from "../../../lib/anim";
import { piece } from "../art";
import { Words as Broken } from "./Words";
import "./night.css";

/** the largest the words on the panel are set, and the smallest, in hundredths of the sign's width */
const MOST = 20;
const LEAST = 4.6;

/** Words as large as their box takes: set at the top size, then taken down a step at a time until nothing sticks out. */
function useFit(ref: RefObject<HTMLElement | null>, words: string) {
  useLayoutEffect(() => {
    const el = ref.current;
    if (!el) return;
    // (each line against its own box: the panel's would count the margin at its right as room, and the words would lean
    // that way. A ？ with half its box left out always sticks out of it: three of those are never too wide)
    const over = () => el.scrollHeight > el.clientHeight + 1 || Array.from(el.children).some((c) => !c.querySelector(".aw-mark") && c.scrollWidth > c.clientWidth + 1);
    const fit = () => {
      let size = MOST;
      // (a word wider than the panel means a smaller size, not a word cut in two: Smoothe / st. Only at the smallest may it be)
      el.style.setProperty("--cut", "normal");
      el.style.setProperty("--fs", `${size}cqw`);
      while (size > LEAST && over()) {
        size *= 0.95;
        el.style.setProperty("--fs", `${size.toFixed(2)}cqw`);
      }
      if (over()) el.style.removeProperty("--cut");
    };
    fit();
    let gone = false;
    // the first sign of a visit is measured before its font is in
    void document.fonts?.ready.then(() => !gone && fit());
    // (a phone turned round, a sign made smaller for the envelope)
    const seen = new ResizeObserver(fit);
    seen.observe(el);
    return () => {
      gone = true;
      seen.disconnect();
    };
  }, [ref, words]);
}

type Words = { main: string; second?: string };

/**
 * The lightbox over the stage, with the title on it: it comes down on its ropes, stops short and sways;
 * another title pulls it up and lets down the next. `under` hangs from its lower edge.
 */
export function Sign({ main, second, under, className = "", onDown, late = 0 }: Words & { under?: ReactNode; className?: string; onDown?: () => void; /** seconds before the first one comes down (the curtain is still opening) */ late?: number }) {
  const [shown, setShown] = useState<Words>({ main, second });
  const board = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const run = useRef<gsap.core.Timeline | null>(null);
  const down = useRef(onDown);
  down.current = onDown;
  const wait = useRef(late);
  useFit(face, `${shown.main}|${shown.second ?? ""}`);

  // another title: up with this one first
  useLayoutEffect(() => {
    if (shown.main === main && shown.second === second) return;
    const el = board.current;
    run.current?.kill();
    if (!el || reduced()) {
      setShown({ main, second });
      return;
    }
    run.current = gsap.timeline({ onComplete: () => setShown({ main, second }) }).to(el, { yPercent: -150, rotate: 0, duration: 0.2, ease: "power2.in" });
  }, [main, second, shown]);

  // and down with the new one (the first one too)
  useLayoutEffect(() => {
    const el = board.current;
    if (!el) return;
    if (reduced()) {
      // (it is simply there; what is heard with it still is)
      const t = window.setTimeout(() => down.current?.(), 0);
      return () => window.clearTimeout(t);
    }
    run.current?.kill();
    run.current = gsap
      .timeline({ delay: wait.current, onStart: () => down.current?.() })
      .fromTo(el, { yPercent: -150, rotate: 0 }, { yPercent: 0, duration: 0.46, ease: "back.out(1.35)" })
      .fromTo(el, { rotate: 2.4 }, { rotate: 0, duration: 1.5, ease: "elastic.out(1.1, 0.32)", clearProps: "transform" }, 0.16);
    gsap.set(el, { yPercent: -150 });
    wait.current = 0;
    return () => {
      run.current?.kill();
    };
  }, [shown]);

  return (
    <div className={`aw-sign ${className}`}>
      <div className="aw-sign-board" ref={board}>
        <i className="aw-rope is-l" aria-hidden="true" />
        <i className="aw-rope is-r" aria-hidden="true" />
        <img src={piece("sign")} alt="" width={1200} height={826} decoding="sync" draggable={false} />
        <i className="aw-sign-lit" aria-hidden="true" />
        <i className="aw-sign-lit is-odd" aria-hidden="true" />
        <div className="aw-sign-face" ref={face}>
          <span className="aw-sign-main">
            <Broken>{shown.main}</Broken>
          </span>
          {shown.second && shown.second !== shown.main && (
            <span className="aw-sign-second">
              <Broken>{shown.second}</Broken>
            </span>
          )}
        </div>
      </div>
      {under}
    </div>
  );
}
