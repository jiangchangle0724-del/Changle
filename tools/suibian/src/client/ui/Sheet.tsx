// A sheet that comes up from the bottom, as on an iPhone: the page dims behind it, its head drags it
// down, a flick lets it go, and it can be caught again on the way. One place for all of them: the
// pickers on the home page, the diet card, the filters, the poster, signing in.
import { X } from "lucide-preact";
import { render, type ComponentChildren } from "preact";
import { useLayoutEffect, useRef } from "preact/hooks";
import { t } from "../i18n";
import { reduced } from "../motion";
import { Trail, reach, rubber, spring, type Run } from "../physics";
import { useBackCloses } from "./common";

/** Its children, drawn straight under <body>: above everything, whatever moves around it. */
function Portal({ children }: { children: ComponentChildren }) {
  const host = useRef<HTMLDivElement | null>(null);
  if (!host.current && typeof document !== "undefined") {
    host.current = document.createElement("div");
    host.current.className = "portal";
  }
  useLayoutEffect(() => {
    const el = host.current!;
    document.body.appendChild(el);
    return () => {
      render(null, el);
      el.remove();
    };
  }, []);
  useLayoutEffect(() => {
    render(<>{children}</>, host.current!);
  });
  return null;
}

type Props = {
  title: string;
  /** It's gone: the page forgets it. */
  close: () => void;
  children: ComponentChildren;
  /** Under the content, always in view: the sheet's one button. */
  foot?: ComponentChildren;
  class?: string;
  /** Given a way to let it down the way a finger would (a choice made closes it). */
  leave?: { current: (() => void) | null };
};

export function Sheet(p: Props) {
  return (
    <Portal>
      <Body {...p} />
    </Portal>
  );
}

function Body({ title, close, children, foot, class: extra = "", leave }: Props) {
  const sheet = useRef<HTMLDivElement>(null);
  const scrim = useRef<HTMLDivElement>(null);
  const y = useRef(0);
  const motion = useRef<Run | null>(null);
  const hold = useRef<{ id: number; from: number; at: number; trail: Trail } | null>(null);
  const leaving = useRef(false);

  /** Its height, kept: asked for on every frame, it would make the phone lay the page out for every frame. */
  const tall = useRef(0);
  const height = () => tall.current || innerHeight;
  useLayoutEffect(() => {
    const el = sheet.current!;
    const measure = () => (tall.current = el.offsetHeight);
    measure();
    const seen = new ResizeObserver(measure);
    seen.observe(el);
    return () => seen.disconnect();
  }, []);
  const show = (v: number) => {
    y.current = v;
    if (sheet.current) sheet.current.style.transform = v ? `translateY(${v}px)` : "";
    if (scrim.current) scrim.current.style.opacity = String(Math.max(0, Math.min(1, 1 - v / height())));
  };
  const go = (to: number, v = 0, end?: () => void) => {
    motion.current?.stop();
    if (reduced()) return show(to), end?.();
    motion.current = spring({ from: y.current, to, v, response: 340, damping: 1 }, show, () => {
      motion.current = null;
      end?.();
    });
  };
  const down = (v = 0) => {
    if (leaving.current) return;
    leaving.current = true;
    go(height(), v, close);
  };
  if (leave) leave.current = () => down();
  useBackCloses(true, () => down());

  useLayoutEffect(() => {
    show(height());
    go(0);
    const before = document.activeElement as HTMLElement | null;
    sheet.current?.focus({ preventScroll: true });
    const page = document.documentElement;
    page.classList.add("under-sheet");
    return () => {
      motion.current?.stop();
      if (!document.querySelector(".portal .sheet:not(.leaving)") || document.querySelectorAll(".portal .sheet").length <= 1) page.classList.remove("under-sheet");
      if (before?.isConnected) before.focus({ preventScroll: true });
    };
  }, []);
  // (a layout effect: heard as soon as the sheet is there, on a slow phone too)
  useLayoutEffect(() => {
    const key = (e: KeyboardEvent) => {
      if (e.key === "Escape") return e.stopPropagation(), down();
      if (e.key !== "Tab" || !sheet.current) return;
      // Tab stays inside while it's up.
      const all = Array.from(sheet.current.querySelectorAll<HTMLElement>("button:not(:disabled), a[href], input, select, textarea, [tabindex='0']")).filter((el) => el.offsetParent !== null);
      if (!all.length) return;
      const [first, last] = [all[0], all[all.length - 1]];
      const on = document.activeElement;
      if (e.shiftKey && (on === first || on === sheet.current)) e.preventDefault(), last.focus();
      else if (!e.shiftKey && on === last) e.preventDefault(), first.focus();
    };
    document.addEventListener("keydown", key);
    return () => document.removeEventListener("keydown", key);
  }, []);

  const release = (e: PointerEvent, cancel = false) => {
    const h = hold.current;
    if (!h || h.id !== e.pointerId) return;
    hold.current = null;
    const v = cancel ? 0 : h.trail.speed(e.timeStamp).y;
    // Where it would come to rest decides: a flick goes, a slow pull past halfway goes, the rest settles back.
    if (!cancel && y.current + reach(v, 260) > height() * 0.5) down(v);
    else go(0, v);
  };

  return (
    <>
      <div class="sheet-scrim" ref={scrim} aria-hidden="true" onClick={() => down()} />
      <div class={`sheet ${extra}`} ref={sheet} role="dialog" aria-modal="true" aria-label={title} tabIndex={-1}>
        <div
          class="sheet-head"
          onPointerDown={(e) => {
            if (!e.isPrimary || (e.target as Element).closest("button")) return;
            leaving.current = false;
            motion.current?.stop();
            hold.current = { id: e.pointerId, from: e.clientY, at: y.current, trail: new Trail() };
            hold.current.trail.add(0, e.clientY, e.timeStamp);
            e.currentTarget.setPointerCapture(e.pointerId);
          }}
          onPointerMove={(e) => {
            const h = hold.current;
            if (!h || h.id !== e.pointerId) return;
            h.trail.add(0, e.clientY, e.timeStamp);
            const to = h.at + e.clientY - h.from;
            show(to >= 0 ? to : rubber(to, height()));
          }}
          onPointerUp={(e) => release(e)}
          onPointerCancel={(e) => release(e, true)}
        >
          <i class="grabber" aria-hidden="true" />
          <h2>{title}</h2>
          <button type="button" class="sheet-close press" aria-label={t("close")} onClick={() => down()}>
            <X aria-hidden="true" />
          </button>
        </div>
        <div class="sheet-body">{children}</div>
        {foot && <div class="sheet-foot">{foot}</div>}
      </div>
    </>
  );
}
