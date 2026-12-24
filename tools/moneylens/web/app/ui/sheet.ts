import type { RefObject } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";

/**
 * A dialog laid over the screen on a step of the history of its own, so that the phone's way back puts it away. `ready`:
 * what to do once it stands (what has the focus). What comes back closes it, `then` once that step is gone, so that a
 * screen opened from it gets a step in its place.
 */
export function useSheet(dialog: RefObject<HTMLDialogElement>, back: () => void, ready: (sheet: HTMLDialogElement) => void): (then?: () => void) => void {
  const leave = useRef<(() => void) | undefined>(undefined);
  const pushed = useRef(false);
  const away = useRef(back);
  away.current = back;
  function finish(): void {
    pushed.current = false;
    dialog.current?.close();
    // (the button it was opened with has the focus again; after typing, a phone's browser would draw a ring round it)
    const opener = document.activeElement;
    if (opener instanceof HTMLElement && matchMedia("(pointer: coarse)").matches) {
      opener.blur();
      opener.focus({ preventScroll: true, focusVisible: false } as FocusOptions);
    }
    away.current();
    leave.current?.();
  }
  function close(then?: () => void): void {
    leave.current = then;
    if (pushed.current && history.state?.asking) history.back();
    else finish();
  }
  useLayoutEffect(() => {
    const sheet = dialog.current!;
    sheet.showModal();
    ready(sheet);
    const detach = attachSheet(sheet, () => close());
    try {
      history.pushState({ ...history.state, asking: true }, "");
      pushed.current = true;
      window.addEventListener("popstate", finish);
    } catch { /* Safari can rate-limit history. Dismissal still works. */ }
    return () => { detach(); window.removeEventListener("popstate", finish); sheet.close(); };
  }, []);
  return close;
}

/** Use the same grip, release and interruption behaviour for both types of phone sheet. */
export function attachSheet(sheet: HTMLElement, back: () => void, enter = true) {
  const off = "translateY(100vh)";
  function settle(sheet: HTMLElement, from: string, close = false) {
    const fade = matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (fade && !close && from !== off) return;
    const style = getComputedStyle(sheet);
    const token = (name: string) => style.getPropertyValue("--" + name).trim();
    const frames = fade ? { opacity: close ? [1, 0] : [0, 1] } : { transform: [from, close ? off : "none"] };
    const motion = sheet.animate(frames, {
      duration: parseFloat(token(fade ? "dur-tab" : "dur-push")),
      easing: token(fade ? "ease-out" : "ease-settle"),
      fill: close ? "forwards" : "none",
    });
    if (!close) return;
    sheet.dataset.dismissed = "";
    motion.onfinish = () => {
      if (sheet.isConnected && sheet.hasAttribute("data-dismissed")) back();
    };
  }
  function grab(start: PointerEvent) {
    const target = start.target;
    if (start.defaultPrevented || !start.isPrimary || start.button || !matchMedia("(max-width: 899px)").matches || !(target instanceof Element) ||
        !target.closest(".sheet-handle, .hero-head, .line-menu strong, .info-sheet strong") || target.closest("button")) return;

    // Catch the presentation position even while arriving or springing back.
    target.setPointerCapture(start.pointerId);
    const transform = getComputedStyle(sheet).transform;
    const held = transform === "none" ? 0 : new DOMMatrixReadOnly(transform).m42;
    const reduce = matchMedia("(prefers-reduced-motion: reduce)");
    const samples: PointerEvent[] = [];
    sheet.getAnimations().forEach((motion) => motion.cancel());
    delete sheet.dataset.dismissed;
    const follow = (event: PointerEvent) => {
      if (event.pointerId !== start.pointerId) return;
      const dy = event.clientY - start.clientY;
      const y = held + dy;
      // Only recent travel contributes to a flick. A fast pull followed by a pause is a hold.
      while (samples.length && event.timeStamp - samples[0]!.timeStamp > 90) samples.shift();
      if (event.type === "pointermove" || event.type === "pointerdown") {
        samples.push(event);
        if (!reduce.matches) sheet.style.transform = `translateY(${y < 0 ? y / (3 - y / 24) : y}px)`;
        return;
      }
      sheet.onpointermove = sheet.onpointercancel = sheet.onpointerup = sheet.onlostpointercapture = null;
      const last = samples[0] ?? event;
      const flick = dy > 24 && event.clientY - last.clientY > (event.timeStamp - last.timeStamp) * 0.5;
      const close = event.type === "pointerup" && dy > Math.abs(event.clientX - start.clientX) &&
        (y > sheet.offsetHeight * 0.3 || flick);
      const from = sheet.style.transform || "none";
      sheet.style.transform = "";
      settle(sheet, from, close);
    };
    follow(start);
    sheet.onpointermove = sheet.onpointercancel = sheet.onpointerup = sheet.onlostpointercapture = follow;
  }

  if (enter && matchMedia("(max-width: 899px)").matches) settle(sheet, off);
  sheet.addEventListener("pointerdown", grab);
  return () => sheet.removeEventListener("pointerdown", grab);
}
