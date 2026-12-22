import type { ComponentChildren } from "preact";
import { useEffect, useRef } from "preact/hooks";
import { t } from "../i18n";

/** Scrolled this far from where something was done, the person has moved on. */
const MOVED_ON = 560;

/**
 * What was just done, over the bar at the bottom, with the way back: in sight wherever on the page it was done. It goes
 * once the next thing is done, once it is put away, or once the page has been scrolled well past.
 */
export function Snack({ said, close, children }: { said: string; close: () => void; children: ComponentChildren }) {
  const done = useRef(close);
  done.current = close;
  useEffect(() => {
    const from = scrollY;
    const moved = (): void => { if (Math.abs(scrollY - from) > MOVED_ON) done.current(); };
    addEventListener("scroll", moved, { passive: true });
    return () => removeEventListener("scroll", moved);
  }, []);
  return <div class="snack">
    <p role="status">{said}</p>
    <div class="snack-ways">
      {children}
      <button type="button" class="snack-close" aria-label={t("snackClose")} onClick={close}><svg viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="M6.5 6.5l11 11M17.5 6.5l-11 11" /></svg></button>
    </div>
  </div>;
}
