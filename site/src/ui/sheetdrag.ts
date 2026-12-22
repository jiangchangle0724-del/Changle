/**
 * Every sheet on the site follows the finger. Written for 两清 (the touch round, Steve 2026-12-12), and
 * since 2026-12-22 both of the site's sheets have it (ui/Sheet and components/Sheet, through useSheetDrag):
 * - a finger on the handle, or anywhere on a sheet that isn't scrolled down, drags it down with
 *   it, and the page behind brightens as it goes; pulled up, it gives a little and no more;
 * - let go, it leaves if it was thrown down or is heading most of the way there (gesture.ts,
 *   `leaves`), and otherwise springs back up, carrying on at the finger's speed;
 * - it leaves by the sheet's own way out (`close`), so whatever closing does (the phone's back
 *   entry, the focus going back) still happens. A sheet that stays open then (one that steps back
 *   a page instead of closing) springs back up;
 * - a finger that lands on it while it springs back, or while it is still rising, catches it where it is.
 * A mouse or a pen drags it by the handle. A tap on the handle still does what it did.
 */
import { leaves, rubber, SLOP, axis, trail } from "./gesture";
import { leave, settle, type Moving } from "./move";

export type SheetParts = {
  /** the sheet itself: what moves */
  sheet: HTMLElement;
  /** its handle: a drag may start there however far the sheet is scrolled, and with a mouse only there */
  handle: string;
  /** what makes the page behind dark: how it looks with the sheet up, and with the sheet gone */
  dim: { on: Element; pseudo?: string; frames: [Keyframe, Keyframe] };
  /** open, and not on its way out */
  live: () => boolean;
  /** the sheet's own way out */
  close: () => void;
};

/** A finger held this long before it moves was pressing (to select, for a menu), not dragging. */
const PRESS_MS = 400;
/** The most a sheet goes up past where it stands, pulled up: a little, to show it's held. */
const GIVE = 24;
/** A click this soon after a drag came from the drag, not from a tap. */
const QUIET_MS = 350;
/** Thrown out and still open after this long, it's one that steps back a page: up it comes again. (A game's
 * card closes by going back a page of the phone's history, which takes a moment to land.) */
const STAYS_MS = 260;
/** Anything inside a sheet that takes a drag for itself says so with this attribute, or with `touch-action: none`. */
const MINE = "[data-no-drag], input[type=range]";

/** A finger or a pointer on the sheet that may become a drag: where and when it came down. */
type Maybe = { id: number; x: number; y: number; t: number; handle: boolean; held: boolean };
/** The sheet being dragged: where the finger had it at 0, how far down it is, how tall it is. */
type Drag = { id: number; y0: number; at: number; height: number; path: ReturnType<typeof trail> };

/** Takes hold of a sheet until the function it returns is called. */
export function holdSheet({ sheet, handle, dim: dark, live, close }: SheetParts): () => void {
  let maybe: Maybe | null = null;
  let drag: Drag | null = null;
  /** on its way somewhere (springing back, leaving), and what moves it */
  let moving: { d: Drag; m: Moving; out: boolean } | null = null;
  let quietUntil = 0;
  /** the page behind being faded by hand, so it can be put back however the sheet closes */
  let dim: Animation | null = null;

  /** Is everything between the finger and the sheet scrolled to its top, and no surface there takes drags for itself? */
  const free = (from: Element) => {
    for (let el: Element | null = from; el && el !== sheet; el = el.parentElement) {
      const s = getComputedStyle(el);
      if (s.touchAction === "none") return false;
      if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight + 1 && (s.overflowY === "auto" || s.overflowY === "scroll")) return false;
    }
    return true;
  };
  /** Where a finger came down, may it drag the sheet? (Not on 林波舞's turned page: there the sheet is turned by a transform of its own.) */
  const mayDrag = (target: Element, onHandle: boolean) => live() && !moving?.out && !document.documentElement.dataset.turned && (onHandle || (!target.closest(MINE) && free(target)));

  /**
   * The page behind, brighter as the sheet goes down: a paused animation, moved by hand. Where a
   * browser can't animate a backdrop, null: it stays as it is, and the sheet's own way out fades it.
   */
  const darken = () => {
    if (dim) return;
    try {
      const a = dark.on.animate(dark.frames, { duration: 1000, fill: "both", pseudoElement: dark.pseudo });
      if (dark.pseudo && (a.effect as KeyframeEffect | null)?.pseudoElement !== dark.pseudo) return a.cancel();
      a.pause();
      a.currentTime = 0;
      dim = a;
    } catch {
      // (it stays as it is)
    }
  };
  /** The page behind as the sheet's own styles have it again. */
  const undim = () => {
    dim?.cancel();
    dim = null;
  };

  /** Where the sheet is shown, `at` pixels down from where it stands (up, a little, with its own colour filling the gap under it). */
  const show = (d: Drag, at: number) => {
    const s = sheet.style;
    s.transform = at ? `translateY(${at}px)` : "";
    s.boxShadow = at < 0 ? `0 ${-at}px 0 0 var(--color-sheet), var(--shadow-sheet)` : "";
    if (dim) dim.currentTime = Math.min(1, Math.max(0, at / Math.max(1, d.height))) * 1000;
  };

  /** Everything this left on the sheet comes off. */
  const clean = () => {
    undim();
    sheet.classList.remove("sheet-held", "sheet-calm", "sheet-flung");
    sheet.style.transform = "";
    sheet.style.boxShadow = "";
  };

  const stopMoving = (): Drag | null => {
    if (!moving) return null;
    const { d, m } = moving;
    moving = null;
    d.at = Math.max(0, m.stop().at);
    return d;
  };

  const begin = (id: number, y: number, t: number, from: Drag | null) => {
    // (still on its way up: from where it has got to)
    const now = from ? from.at : Math.max(0, new DOMMatrixReadOnly(getComputedStyle(sheet).transform).m42);
    for (const a of sheet.getAnimations()) if (a !== dim && !("animationName" in a) && !("transitionProperty" in a)) a.cancel();
    const d: Drag = { id, y0: y - now, at: now, height: sheet.getBoundingClientRect().height, path: trail() };
    sheet.classList.add("sheet-held");
    sheet.classList.remove("sheet-calm");
    darken();
    d.path.add(t, 0, y);
    drag = d;
    show(d, d.at);
  };

  const move = (y: number, t: number) => {
    const d = drag!;
    d.path.add(t, 0, y);
    const raw = y - d.y0;
    d.at = raw >= 0 ? raw : rubber(raw, GIVE);
    show(d, d.at);
  };

  /** Back where it stands, from wherever it is, going `speed`. */
  const back = (d: Drag, speed: number) => {
    let done = false;
    const m = settle(
      d.at,
      speed,
      (at) => show(d, at),
      () => {
        done = true;
        if (moving?.d === d) moving = null;
        undim();
        show(d, 0);
        sheet.classList.replace("sheet-held", "sheet-calm");
      },
      true,
    );
    if (!done) moving = { d, m, out: false };
  };

  /** Off the bottom of the screen, by the sheet's own way out. */
  const out = (d: Drag, speed: number) => {
    sheet.classList.add("sheet-flung");
    // (past its own height and its shadow's, it's out of sight)
    const mine = { d, m: leave(d.at, d.height + window.innerHeight * 0.05, speed, (at) => show(d, at)), out: true };
    moving = mine;
    quietUntil = 0;
    close();
    quietUntil = performance.now() + QUIET_MS;
    const since = performance.now();
    const look = () => {
      if (moving !== mine || !sheet.isConnected) return;
      if (!live()) {
        // (where the page behind can't be faded by hand, the sheet's own way out fades it)
        if (!dim) sheet.classList.remove("sheet-held");
        return;
      }
      if (performance.now() - since < STAYS_MS) return void requestAnimationFrame(look);
      d.at = Math.max(0, mine.m.stop().at);
      moving = null;
      sheet.classList.remove("sheet-flung");
      back(d, 0);
    };
    requestAnimationFrame(look);
  };

  const end = (t: number, cancelled: boolean) => {
    const d = drag;
    drag = null;
    if (!d) return;
    quietUntil = performance.now() + QUIET_MS;
    const speed = cancelled ? 0 : d.path.speed(t).y;
    if (!cancelled && d.at > 0 && live() && leaves(d.at, speed, d.height)) out(d, speed);
    else back(d, speed);
  };

  // ---------- fingers: touch events, so a drag can be told from a scroll before the page scrolls ----------
  const onTouchStart = (e: TouchEvent) => {
    if (e.touches.length > 1) {
      // a second finger: whatever the first was doing stops here (a sheet in hand goes back)
      maybe = null;
      end(e.timeStamp, true);
      return;
    }
    const touch = e.changedTouches[0];
    const target = e.target as Element;
    // (a finger on the page behind a dialog is on its backdrop, which is the dialog's: that's not the sheet)
    const r = sheet.getBoundingClientRect();
    if (target === sheet && (touch.clientY < r.top || touch.clientY > r.bottom || touch.clientX < r.left || touch.clientX > r.right)) return;
    // a sheet springing back is caught where it is, and is in hand at once
    const caught = moving && !moving.out ? stopMoving() : null;
    maybe = null;
    if (caught) return begin(touch.identifier, touch.clientY, e.timeStamp, caught);
    const onHandle = !!target.closest(handle);
    if (mayDrag(target, onHandle)) maybe = { id: touch.identifier, x: touch.clientX, y: touch.clientY, t: e.timeStamp, handle: onHandle, held: false };
  };

  const touchOf = (list: TouchList, id: number) => Array.from(list).find((t) => t.identifier === id);

  const onTouchMove = (e: TouchEvent) => {
    if (drag) {
      const touch = touchOf(e.touches, drag.id);
      if (!touch) return;
      if (e.cancelable) e.preventDefault();
      return move(touch.clientY, e.timeStamp);
    }
    const m = maybe;
    if (!m) return;
    const touch = touchOf(e.touches, m.id);
    if (!touch) return;
    const dx = touch.clientX - m.x;
    const dy = touch.clientY - m.y;
    // held still a while first: a press. Up, or across: a scroll of the list or of a row, not ours
    if (!m.handle && !m.held && (e.timeStamp - m.t > PRESS_MS || dy < 0 || Math.abs(dx) > Math.abs(dy) + 2)) {
      maybe = null;
      return;
    }
    // still deciding: the page holds still meanwhile, so the decision isn't overtaken by a scroll
    if (e.cancelable) {
      e.preventDefault();
      m.held = true;
    }
    const way = axis(dx, dy, SLOP);
    if (!way) return;
    maybe = null;
    if (way === "y" && (dy > 0 || m.handle)) {
      begin(m.id, m.y, m.t, null);
      move(touch.clientY, e.timeStamp);
    }
  };

  const onTouchEnd = (e: TouchEvent) => {
    if (drag && touchOf(e.changedTouches, drag.id)) {
      // (no click from a finger that dragged)
      if (e.cancelable) e.preventDefault();
      end(e.timeStamp, e.type === "touchcancel");
    }
    if (maybe && touchOf(e.changedTouches, maybe.id)) maybe = null;
  };

  // ---------- a mouse or a pen: by the handle ----------
  let pointer: Maybe | null = null;
  const onPointerDown = (e: PointerEvent) => {
    const target = e.target as Element;
    const grip = target.closest?.<HTMLElement>(handle);
    if (!grip || e.pointerType === "touch" || e.button !== 0 || !mayDrag(target, true)) return;
    // (a button standing on the handle, like ✕, is a button)
    const button = target.closest("button, a, input");
    if (button && button !== grip) return;
    const caught = moving && !moving.out ? stopMoving() : null;
    try {
      grip.setPointerCapture(e.pointerId);
    } catch {
      // (a pointer already gone)
    }
    if (caught) begin(e.pointerId, e.clientY, e.timeStamp, caught);
    else pointer = { id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, handle: true, held: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === "touch") return;
    if (drag?.id === e.pointerId) return move(e.clientY, e.timeStamp);
    const p = pointer;
    if (p?.id !== e.pointerId) return;
    const way = axis(e.clientX - p.x, e.clientY - p.y, SLOP);
    if (!way) return;
    pointer = null;
    if (way === "y") {
      begin(p.id, p.y, p.t, null);
      move(e.clientY, e.timeStamp);
    }
  };
  const onPointerUp = (e: PointerEvent) => {
    if (pointer?.id === e.pointerId) pointer = null;
    // (a pointer the handle lost hold of, the handle gone from under it, is let go of: the sheet goes back)
    if (drag?.id === e.pointerId && e.pointerType !== "touch") end(e.timeStamp, e.type !== "pointerup");
  };

  /** The click that ends a drag with a mouse (or the odd phone that sends one): it came from the drag. */
  const onClick = (e: MouseEvent) => {
    if (performance.now() >= quietUntil) return;
    quietUntil = 0;
    e.stopPropagation();
    e.preventDefault();
  };

  const onClosed = () => {
    drag = maybe = pointer = null;
    moving?.m.stop();
    moving = null;
    clean();
  };

  const on: [string, EventListener, AddEventListenerOptions][] = [
    ["touchstart", onTouchStart as EventListener, { passive: true }],
    ["touchmove", onTouchMove as EventListener, { passive: false }],
    ["touchend", onTouchEnd as EventListener, { passive: false }],
    ["touchcancel", onTouchEnd as EventListener, { passive: false }],
    ["pointerdown", onPointerDown as EventListener, {}],
    ["pointermove", onPointerMove as EventListener, {}],
    ["pointerup", onPointerUp as EventListener, {}],
    ["pointercancel", onPointerUp as EventListener, {}],
    ["lostpointercapture", onPointerUp as EventListener, {}],
    ["click", onClick as EventListener, { capture: true }],
    ["close", onClosed, {}],
  ];
  for (const [type, fn, opts] of on) sheet.addEventListener(type, fn, opts);
  return () => {
    for (const [type, fn, opts] of on) sheet.removeEventListener(type, fn, opts);
    onClosed();
  };
}
