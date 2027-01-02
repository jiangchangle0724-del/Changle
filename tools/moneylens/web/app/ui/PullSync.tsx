// Pull down on the installed home to sync it. Loaded only there (Dashboard.tsx): a browser's own page has its own pull.
import { useEffect, useRef, useState } from "preact/hooks";
import type { Store } from "../../../src/vault/sync";
import { t } from "../i18n";
import { SyncLine, type Sync } from "./common";
import { milliseconds } from "./meters";
import { isDemo, roomRemote } from "./room";

/** Pull only on the installed home. An ordinary upward scroll, a pinch, a scrub and a swipe stay with their owners. */
export function PullSync({ store, refresh }: { store: Store; refresh: () => void }) {
  const ref = useRef<HTMLDivElement>(null);
  const [phase, setPhase] = useState<"idle" | "pull" | "ready" | "working" | "done">("idle");
  const [problem, setProblem] = useState<Sync | null>(null);
  useEffect(() => {
    const dash = ref.current?.parentElement;
    const home = dash?.closest("main");
    if (!dash || !home) return;
    const threshold = 72;
    const reduced = matchMedia("(prefers-reduced-motion: reduce)");
    const css = getComputedStyle(dash);
    let start: Touch | undefined, drag = false, y = 0, origin = 0;
    let busy = false, left = false, timer: number | undefined, motion: Animation | undefined;
    const shift = (n: number) => `translateY(${n}px)`;
    // Keep a paused timeline under the finger. Catch the return at its painted position.
    const settle = (to: number) => {
      motion?.cancel();
      motion = undefined;
      if (reduced.matches || y === to) {
        if (!to) setPhase("idle");
        return;
      }
      motion = dash.animate({ transform: [shift(y), shift(to)] }, {
        duration: milliseconds(css, "--dur-emphasis"),
        easing: css.getPropertyValue("--ease-pop").trim(), fill: "forwards",
      });
      y = to;
      if (!to) motion.onfinish = (event) => {
        if (event.target !== motion) return;
        motion?.cancel();
        motion = undefined;
        setPhase("idle");
      };
    };
    const sync = async () => {
      busy = true;
      setPhase("working");
      settle(56);
      // The demo's room supplies its in-memory remote here too.
      const remote = roomRemote();
      let result;
      try {
        await store.flush();
        if (left) return;
        result = await store.sync(remote);
      } catch { /* SyncLine has the message for a failed device write. */ }
      if (left) return;
      // Return through the normal door if this device no longer has the open vault.
      const { pending } = store.status();
      if (!pending && (remote.signedOut !== null || remote.locked || (result && !result.ok && result.why === "wrong-vault"))) return location.reload();
      refresh();
      if (!result?.ok || pending) {
        setProblem(!result ? { why: "device" } : result.ok ? { pending } : result.why === "offline" ? "offline" : { why: result.why });
        busy = false;
        settle(0);
        return;
      }
      setProblem(null);
      setPhase("done");
      timer = window.setTimeout(() => {
        busy = false;
        settle(0);
        // An initial offline/error notice belongs to Home. Reopen only after a successful retry and
        // only with a clean store, so it cannot keep showing an obsolete warning above the new figures.
        if (!isDemo() && !home.querySelector(".hero > .sync-state") && !store.status().pending &&
            !home.querySelector('form, dialog[open], [role="dialog"], [aria-busy=true]')) location.reload();
      }, 700);
    };
    const end = (e: TouchEvent) => {
      if (!start) return;
      if (drag && y >= threshold && e.type === "touchend" && !e.touches.length) void sync();
      else if (drag || motion) settle(0);
      drag = false;
      start = undefined;
    };
    const down = (e: TouchEvent) => {
      if (e.touches.length !== 1) return end(e);
      if (busy || window.scrollY > 0 || (window.visualViewport?.scale ?? 1) > 1 ||
        home.querySelector('.hero[aria-busy=true], .wallet-toggle[aria-expanded=true]') ||
        (e.target as Element).closest('input, textarea, select, [role=slider]')) return;
      start = e.touches[0];
      // (what the finger lies on can be taken away under it, a flower's empty place when the flower comes. That alone is then
      // told that the finger is up, and the page would stay pulled down)
      for (const what of ["touchend", "touchcancel"] as const) (e.target as HTMLElement).addEventListener(what, end);
      motion?.pause();
      origin = y = motion && css.transform !== "none" ? Math.max(0, new DOMMatrixReadOnly(css.transform).m42) : 0;
    };
    const move = (e: TouchEvent) => {
      if (!start) return;
      const point = e.touches[0];
      if (!point || e.touches.length !== 1 || !e.cancelable) return end(e);
      const dy = point.clientY - start.clientY;
      if (!drag) {
        if (Math.abs(dy) <= Math.abs(point.clientX - start.clientX) || (dy < 0 && !origin)) return end(e);
        drag = true;
        motion?.cancel();
        motion = undefined;
        if (!reduced.matches) {
          motion = dash.animate({ transform: [shift(0), shift(2 * threshold)] }, { duration: 2 * threshold, fill: "both" });
          motion.pause();
        }
      }
      e.preventDefault();
      y = Math.max(0, Math.min(origin + dy, 2 * threshold));
      if (motion) motion.currentTime = y;
      setPhase(y >= threshold ? "ready" : "pull");
    };
    home.addEventListener("touchstart", down, { passive: true });
    home.addEventListener("touchmove", move, { passive: false });
    home.addEventListener("touchend", end);
    home.addEventListener("touchcancel", end);
    return () => {
      left = true;
      clearTimeout(timer);
      motion?.cancel();
      home.removeEventListener("touchstart", down);
      home.removeEventListener("touchmove", move);
      home.removeEventListener("touchend", end);
      home.removeEventListener("touchcancel", end);
    };
  }, [store]);
  return <>
    <div class="pull-sync" ref={ref} data-phase={phase}>
      {phase === "done" || phase === "working" ? <SyncLine sync={phase} /> : t(phase === "ready" ? "pullReady" : "pullSync")}
    </div>
    {problem && <div class="pull-note"><SyncLine sync={problem} /></div>}
  </>;
}
