import { useCallback, useEffect, useRef, useState } from "react";

type Doc = Document & { webkitFullscreenEnabled?: boolean; webkitFullscreenElement?: Element | null; webkitExitFullscreen?: () => void };
type El = HTMLElement & { webkitRequestFullscreen?: () => void };
const doc = () => document as Doc;
const isFull = () => !!(doc().fullscreenElement ?? doc().webkitFullscreenElement);
/** (an iPhone has none; a TV's own browser may already fill the screen and say it can't) */
const canFull = () => !!(doc().fullscreenEnabled ?? doc().webkitFullscreenEnabled);

/**
 * Full screen on the big screen: a button, the F key, and the first click anywhere on the picture (or OK on
 * a remote), once. Someone who leaves it again isn't asked again. `waiting`: that first click hasn't come.
 */
export function useFullscreen() {
  const [full, setFull] = useState(isFull);
  const [waiting, setWaiting] = useState(() => canFull() && !isFull());
  const enter = useCallback(() => {
    setWaiting(false);
    if (!canFull() || isFull()) return;
    const el = document.documentElement as El;
    try {
      if (el.requestFullscreen) void el.requestFullscreen({ navigationUI: "hide" }).catch(() => {});
      else el.webkitRequestFullscreen?.();
    } catch {
      /* the browser said no: the page works as it is */
    }
  }, []);
  const leave = useCallback(() => {
    if (!isFull()) return;
    if (doc().exitFullscreen) void doc().exitFullscreen().catch(() => {});
    else doc().webkitExitFullscreen?.();
  }, []);
  const toggle = useCallback(() => (isFull() ? leave() : enter()), [enter, leave]);
  const first = useRef(waiting);
  first.current = waiting;
  useEffect(() => {
    const sync = () => {
      setFull(isFull());
      if (isFull()) setWaiting(false);
    };
    const busy = (e: Event) => (e.target as Element | null)?.closest?.("button, a, input, textarea, label, form, [role=dialog]");
    const onClick = (e: MouseEvent) => first.current && !busy(e) && enter();
    const onKey = (e: KeyboardEvent) => {
      if (e.metaKey || e.ctrlKey || e.altKey || (e.target as Element | null)?.closest?.("input, textarea")) return;
      if (e.key === "f" || e.key === "F") toggle();
      else if (first.current && (e.key === "Enter" || e.key === " ") && !busy(e)) enter();
    };
    document.addEventListener("fullscreenchange", sync);
    document.addEventListener("webkitfullscreenchange", sync);
    window.addEventListener("click", onClick);
    window.addEventListener("keydown", onKey);
    return () => {
      document.removeEventListener("fullscreenchange", sync);
      document.removeEventListener("webkitfullscreenchange", sync);
      window.removeEventListener("click", onClick);
      window.removeEventListener("keydown", onKey);
    };
  }, [enter, toggle]);
  return { can: canFull(), full, waiting, toggle, leave };
}
