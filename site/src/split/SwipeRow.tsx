/**
 * An expense's row that slides aside under a finger (the touch round, Steve 2026-12-12), with
 * 再记一笔 and 删除 behind it, as a phone's own lists have; and a payment's (已转), with 撤销 behind it (2026-12-22).
 * - It follows the finger across; a drag up or down is the page scrolling, and the row never moves
 *   (the browser has up and down: CSS `touch-action: pan-y`). Let go, it opens if it was thrown
 *   toward the start or is heading most of the way there, and closes otherwise (swipe.ts), getting
 *   there at the finger's speed (move.ts). It never deletes by itself, however far it's thrown.
 * - A drag is not a tap: the row doesn't open the expense when the finger lifts. A tap on an open
 *   row closes it. An open one is slid back from anywhere on it, its buttons too, and that presses
 *   none of them (a finger on an iPhone began there, 2026-12-23).
 * - One open at a time: it closes when another starts to slide, the page scrolls, a finger comes
 *   down anywhere else, Esc, or the list changes under it.
 * - The buttons behind a closed row are out of reach (inert). All are where a tap on the row goes too
 *   (记一笔, Paid.tsx), for a keyboard, a screen reader, or anyone who never finds the gesture.
 * - The first time a phone shows a list that has one, the top row slides a little aside and back,
 *   to show it can.
 */
import { CopyPlus, Trash2, Undo2 } from "lucide-react";
import { useEffect, useRef, useState, type ReactNode } from "react";
import type { Lang } from "../i18n";
import { reduced } from "../lib/motion";
import { haptic } from "../lib/sound";
import { axis, SLOP, trail } from "./gesture";
import { leave, settle, type Moving } from "./move";
import { restAt, shownAt } from "./swipe";
import { say } from "./words";

/** How far in from the screen's left edge a finger must start: nearer, it's the phone's own way back. */
const EDGE = 24;
/** A click this soon after a slide came from the slide. */
const QUIET_MS = 400;
/** Where a phone remembers it has shown a row slide aside once. */
const HINTED = "changle.split.swipeHint";

/** The one row open (or sliding) on the page. */
let opened: { close: () => void } | null = null;

export function SwipeRow({
  what,
  lang,
  hint,
  reset,
  onAgain,
  onDelete,
  undo,
  children,
}: {
  /** what the expense was for, as its row says it: in what the buttons say to a screen reader */
  what: string;
  lang: Lang;
  /** the top row of the list: it may show, once on a phone, that it slides */
  hint?: boolean;
  /** anything that, changed, means the list changed under it (it closes) */
  reset?: string;
  onAgain?: () => void;
  onDelete: () => void;
  /** a payment's row (已转): what is behind it takes that back, and is said so */
  undo?: boolean;
  children: ReactNode;
}) {
  const wrap = useRef<HTMLDivElement>(null);
  const face = useRef<HTMLDivElement>(null);
  const acts = useRef<HTMLDivElement>(null);
  const [open, setOpen] = useState(false);
  const st = useRef({
    at: 0,
    width: 0,
    moving: null as Moving | null,
    drag: null as { id: number; x: number; y: number; from: number; going: boolean; onActs: boolean; path: ReturnType<typeof trail> } | null,
    slid: 0,
    /** the last slide began on one of the buttons */
    onActs: false,
  });
  const self = useRef({ close: () => {} });

  /** Where the row is shown: the face moved across, and as much of what's behind it in sight as it uncovers. */
  const show = (at: number) => {
    st.current.at = at;
    if (face.current) face.current.style.transform = at ? `translateX(${at}px)` : "";
    if (acts.current) {
      acts.current.style.clipPath = `inset(0 0 0 ${Math.max(0, st.current.width + Math.min(0, at))}px)`;
      // (shut, nothing of it is there at all: not for a screen reader, nor for a check of the colours over it)
      acts.current.style.visibility = at < 0 ? "visible" : "";
    }
  };

  /** To `to` (0 closed, -width open), from wherever it is, going `speed`. */
  const go = (to: number, speed: number) => {
    const s = st.current;
    s.moving?.stop();
    setOpen(to !== 0);
    let done = false;
    const m = settle(
      s.at - to,
      speed,
      (at) => show(to + at),
      () => {
        done = true;
        s.moving = null;
        show(to);
      },
      to === 0,
    );
    s.moving = done ? null : m;
    if (to === 0 && opened === self.current) opened = null;
    if (to !== 0) {
      if (opened && opened !== self.current) opened.close();
      opened = self.current;
    }
  };
  self.current.close = () => {
    if (st.current.at !== 0 || st.current.moving) go(0, 0);
    else setOpen(false);
  };

  // open: anything else on the page closes it (a scroll, a finger elsewhere, Esc)
  useEffect(() => {
    if (!open) return;
    const close = () => self.current.close();
    const down = (e: PointerEvent) => {
      if (!face.current?.parentElement?.contains(e.target as Node)) close();
    };
    const key = (e: KeyboardEvent) => e.key === "Escape" && close();
    window.addEventListener("scroll", close, { passive: true, capture: true });
    document.addEventListener("pointerdown", down, true);
    document.addEventListener("keydown", key);
    return () => {
      window.removeEventListener("scroll", close, { capture: true });
      document.removeEventListener("pointerdown", down, true);
      document.removeEventListener("keydown", key);
    };
  }, [open]);

  // A finger sliding the row across holds the page still: no scroll then, and the phone's own gesture
  // never sees a throw (a browser that did would swallow the next tap, the one that closes the row).
  // (React's touch listeners can't hold anything: this one is the page's own.)
  useEffect(() => {
    const el = wrap.current;
    if (!el) return;
    const hold = (e: TouchEvent) => {
      if (st.current.drag?.going && e.cancelable) e.preventDefault();
    };
    el.addEventListener("touchmove", hold, { passive: false });
    return () => el.removeEventListener("touchmove", hold);
  }, []);

  // the list changed under it: closed
  useEffect(() => self.current.close(), [reset]);

  // gone from the page: nothing of it left moving, and not the open one any more
  useEffect(
    () => () => {
      st.current.moving?.stop();
      if (opened === self.current) opened = null;
    },
    [],
  );

  // once on a phone: the top row slides a little aside and back, to show it can
  useEffect(() => {
    if (!hint || reduced()) return;
    try {
      if (localStorage.getItem(HINTED)) return;
    } catch {
      return;
    }
    const timer = window.setTimeout(() => {
      const s = st.current;
      if (s.drag || s.at !== 0 || !acts.current) return;
      try {
        localStorage.setItem(HINTED, "1");
      } catch {
        // (a phone that keeps nothing: it may show it again)
      }
      s.width = acts.current.offsetWidth;
      s.moving = leave(0, -s.width / 4, 0, show, () => {
        s.moving = settle(-s.width / 4, 0, show, () => {
          s.moving = null;
          show(0);
        });
      });
    }, 500);
    return () => window.clearTimeout(timer);
  }, [hint]);

  return (
    <div
      className="split-swipe"
      ref={wrap}
      onPointerDown={(e) => {
        const s = st.current;
        if (!e.isPrimary || e.button !== 0 || e.clientX <= EDGE) return;
        // a row on its way somewhere is caught where it is
        if (s.moving) {
          s.at = s.moving.stop().at;
          s.moving = null;
        }
        s.width = acts.current?.offsetWidth ?? 0;
        s.drag = { id: e.pointerId, x: e.clientX, y: e.clientY, from: s.at, going: false, onActs: !!acts.current?.contains(e.target as Node), path: trail() };
        s.drag.path.add(e.timeStamp, e.clientX, 0);
      }}
      onPointerMove={(e) => {
        const s = st.current;
        const d = s.drag;
        if (!d || d.id !== e.pointerId) return;
        if (!d.going) {
          const way = axis(e.clientX - d.x, e.clientY - d.y, SLOP);
          if (!way) return;
          if (way === "y") {
            s.drag = null;
            return;
          }
          d.going = true;
          s.onActs = d.onActs;
          // another row open closes as this one starts
          if (opened && opened !== self.current) opened.close();
          try {
            e.currentTarget.setPointerCapture(e.pointerId);
          } catch {
            // (a pointer already gone)
          }
        }
        d.path.add(e.timeStamp, e.clientX, 0);
        show(shownAt(d.from + e.clientX - d.x, s.width));
      }}
      onPointerUp={(e) => {
        const s = st.current;
        const d = s.drag;
        s.drag = null;
        if (!d || d.id !== e.pointerId || !d.going) return;
        s.slid = e.timeStamp;
        const to = restAt(s.at, d.path.speed(e.timeStamp).x, s.width);
        if (to !== 0 && d.from === 0) haptic();
        go(to, d.path.speed(e.timeStamp).x);
      }}
      onPointerCancel={(e) => {
        const s = st.current;
        const d = s.drag;
        s.drag = null;
        if (d?.going && d.id === e.pointerId) go(d.from, 0);
      }}
      onClickCapture={(e) => {
        const s = st.current;
        // (a tap on a button the row has only just uncovered is a tap; a slide that began on one isn't)
        if (acts.current?.contains(e.target as Node) && !s.onActs) return;
        // the click a slide ends with (a mouse sends one): it came from the slide, and does nothing
        if (s.slid && e.timeStamp - s.slid < QUIET_MS) {
          e.stopPropagation();
          e.preventDefault();
          s.slid = 0;
          return;
        }
        if (acts.current?.contains(e.target as Node)) return;
        // a tap on an open row closes it, and opens nothing
        if (open) {
          e.stopPropagation();
          e.preventDefault();
          self.current.close();
        }
      }}
    >
      <div className="split-swipe-acts" ref={acts} inert={!open} aria-hidden={!open}>
        {onAgain && (
          <button
            type="button"
            className="split-swipe-act is-again"
            aria-label={say(lang, "againFor", { what })}
            onClick={() => {
              self.current.close();
              onAgain();
            }}
          >
            <CopyPlus aria-hidden="true" />
            <span>{say(lang, "again")}</span>
          </button>
        )}
        <button
          type="button"
          className={`split-swipe-act ${undo ? "is-undo" : "is-delete"}`}
          aria-label={say(lang, undo ? "undoPaidFor" : "deleteFor", { what })}
          onClick={() => {
            haptic(12);
            if (opened === self.current) opened = null;
            onDelete();
          }}
        >
          {undo ? <Undo2 aria-hidden="true" /> : <Trash2 aria-hidden="true" />}
          <span>{say(lang, undo ? "undo" : "delete")}</span>
        </button>
      </div>
      <div className="split-swipe-face" ref={face}>
        {children}
      </div>
    </div>
  );
}
