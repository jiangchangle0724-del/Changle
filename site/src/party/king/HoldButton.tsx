import { useEffect, useRef, type ReactNode } from "react";

/** Held down it shows, let go it hides: a finger, a mouse, or the space bar. */
export function HoldButton({ children, onHold, primary = false, label }: { children: ReactNode; onHold: (on: boolean) => void; primary?: boolean; label?: string }) {
  const on = useRef(false);
  const hold = useRef(onHold);
  hold.current = onHold;
  const set = (x: boolean) => {
    if (on.current === x) return;
    on.current = x;
    hold.current(x);
  };
  // (gone while it's held: nothing stays showing)
  useEffect(
    () => () => {
      if (on.current) hold.current(false);
    },
    [],
  );
  return (
    <button
      type="button"
      className={`btn btn-lg ${primary ? "btn-primary kg-wide" : "btn-quiet kg-tight"}`}
      aria-label={label}
      onPointerDown={(e) => {
        try {
          e.currentTarget.setPointerCapture(e.pointerId);
        } catch {
          // (the finger's already gone)
        }
        set(true);
      }}
      onPointerUp={() => set(false)}
      onPointerCancel={() => set(false)}
      onLostPointerCapture={() => set(false)}
      onKeyDown={(e) => {
        if (e.key === " " || e.key === "Enter") {
          e.preventDefault();
          set(true);
        }
      }}
      onKeyUp={() => set(false)}
      onBlur={() => set(false)}
      onContextMenu={(e) => e.preventDefault()}
    >
      {children}
    </button>
  );
}
