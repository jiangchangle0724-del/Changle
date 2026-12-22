import { useEffect, useRef, useState, type ReactNode } from "react";
import { haptic, sfx } from "../../lib/sfx";

/**
 * A button that has to be meant: it fills while the finger stays down and does its thing when it's
 * full; let go sooner and nothing has happened. A keyboard holds it the same way; a screen reader,
 * which can't hold, taps twice.
 */
export function HoldButton({ children, again, ms = 850, onDone, onHold, className = "", disabled }: { children: ReactNode; /** said instead of the label after a tap that can't be held */ again: string; ms?: number; onDone: () => void; onHold?: (on: boolean) => void; className?: string; disabled?: boolean }) {
  const [held, setHeld] = useState(false);
  const [armed, setArmed] = useState(false);
  const [short, setShort] = useState(0);
  const t = useRef(0);
  const last = useRef(0);
  const tick = useRef(0);
  const how = useRef<"finger" | "key" | null>(null);
  /** when the finger went down, by its own clock */
  const from = useRef(0);
  const done = useRef(false);
  const calls = useRef({ onDone, onHold });
  calls.current = { onDone, onHold };
  const stop = (finished = false) => {
    if (!how.current) return;
    how.current = null;
    window.clearTimeout(t.current);
    cancelAnimationFrame(last.current);
    window.clearInterval(tick.current);
    setHeld(false);
    calls.current.onHold?.(false);
    if (!finished) setShort((n) => n + 1);
  };
  const finish = () => {
    done.current = true;
    stop(true);
    haptic([18, 30, 60]);
    calls.current.onDone();
  };
  // held long enough by the finger's own clock counts, also when a slow phone hasn't got round to it yet
  const release = (at: number) => (how.current && at - from.current >= ms ? finish() : stop());
  const start = (by: "finger" | "key", at: number) => {
    if (how.current || done.current || disabled) return;
    how.current = by;
    from.current = at;
    setHeld(true);
    setArmed(false);
    haptic(10);
    sfx.tap();
    calls.current.onHold?.(true);
    let n = 0;
    tick.current = window.setInterval(() => {
      n++;
      haptic(5);
      sfx.tick(0.5 + n * 0.09);
    }, ms / 7);
    t.current = window.setTimeout(() => {
      // a busy phone may not have said yet that the finger has gone: one frame more, and it has
      last.current = requestAnimationFrame(finish);
    }, ms);
  };
  useEffect(
    () => () => {
      window.clearTimeout(t.current);
      cancelAnimationFrame(last.current);
      window.clearInterval(tick.current);
    },
    [],
  );
  return (
    <button
      type="button"
      className={`uc-hold ${className}`}
      data-held={held || undefined}
      data-copy-off
      disabled={disabled}
      style={{ "--hold": `${ms}ms` } as React.CSSProperties}
      onPointerDown={(e) => {
        if (e.pointerType === "mouse" && e.button !== 0) return;
        e.currentTarget.setPointerCapture(e.pointerId);
        start("finger", e.timeStamp);
      }}
      onPointerUp={(e) => release(e.timeStamp)}
      onPointerCancel={() => stop()}
      onLostPointerCapture={() => stop()}
      onKeyDown={(e) => {
        if ((e.key === " " || e.key === "Enter") && !e.repeat) {
          e.preventDefault();
          start("key", e.timeStamp);
        }
      }}
      onKeyUp={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          release(e.timeStamp);
        }
      }}
      onBlur={() => stop()}
      onContextMenu={(e) => e.preventDefault()}
      onClick={(e) => {
        // a click nobody pressed for: a screen reader's double tap
        if (e.detail !== 0 || how.current || done.current) return;
        if (armed) {
          done.current = true;
          onDone();
        } else setArmed(true);
      }}
    >
      <i className="uc-hold-fill" aria-hidden="true" />
      <span className="uc-hold-label" key={short} data-short={short > 0 || undefined}>
        {armed ? again : children}
      </span>
    </button>
  );
}
