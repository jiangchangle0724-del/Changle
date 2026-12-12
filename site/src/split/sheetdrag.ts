/**
 * 两清's sheets follow the finger (the touch round, Steve 2026-12-12). Every sheet in 两清 is the
 * site's own (ui/Sheet: a `<dialog class="ui-sheet">`), which closes on a swipe of its handle only
 * once the finger lifts, and doesn't move with it. While 两清 is open, this takes hold of them from
 * outside, without changing the shared component:
 * - a finger on the handle, or anywhere on a sheet that isn't scrolled down, drags it down with
 *   it, and the page behind brightens as it goes; pulled up, it gives a little and no more;
 * - let go, it leaves if it was thrown down or is heading most of the way there (gesture.ts,
 *   `leaves`), and otherwise springs back up, carrying on at the finger's speed;
 * - it leaves by the sheet's own way out (a click on its handle), so whatever closing does (the
 *   phone's back entry, the focus going back) still happens. A sheet that stays open then (one
 *   that steps back a page instead of closing) springs back up;
 * - a finger that lands on it while it springs back catches it where it is.
 * A mouse or a pen drags it by the handle. A tap on the handle still closes it, as before.
 */
import { leaves, rubber, SLOP, axis, trail } from "./gesture";
import { leave, settle, type Moving } from "./move";

/** A finger held this long before it moves was pressing (to select, for a menu), not dragging. */
const PRESS_MS = 400;
/** The most a sheet goes up past where it stands, pulled up: a little, to show it's held. */
const GIVE = 24;
/** A click this soon after a drag came from the drag, not from a tap. */
const QUIET_MS = 350;
/** Anything inside a sheet that takes a drag for itself says so with this attribute. */
const MINE = "[data-no-drag], input[type=range]";

type Sheet = HTMLDialogElement;
/** A finger or a pointer on a sheet that may become a drag: where and when it came down. */
type Maybe = { sheet: Sheet; id: number; x: number; y: number; t: number; handle: boolean; held: boolean };
/** A sheet being dragged: where the finger had it at 0, how far down it is, how tall it is. */
type Drag = { sheet: Sheet; id: number; y0: number; at: number; height: number; path: ReturnType<typeof trail>; dim: Animation | null };

const isSheet = (el: unknown): el is Sheet => el instanceof HTMLDialogElement && el.classList.contains("ui-sheet");
/** Open, and not on its way out. */
const live = (s: Sheet) => s.open && !s.classList.contains("ui-sheet-leaving") && !s.classList.contains("split-sheet-flung");

/** Is everything between the finger and the sheet scrolled to its top (so a drag down is the sheet's, not a scroll)? */
function atTop(from: Element, sheet: Sheet): boolean {
  for (let el: Element | null = from; el && el !== sheet; el = el.parentElement) {
    if (el.scrollTop > 0 && el.scrollHeight > el.clientHeight + 1) {
      const y = getComputedStyle(el).overflowY;
      if (y === "auto" || y === "scroll") return false;
    }
  }
  return true;
}

/** Each sheet's backdrop being faded by hand (dimmer), so it can be put back however the sheet closes. */
const dims = new WeakMap<Sheet, Animation>();

/**
 * The page behind a sheet, made fainter as it goes down: a paused animation of its backdrop's
 * opacity, moved by hand. Where a browser can't animate a backdrop, null: it stays as it is, and
 * the sheet's own way out fades it.
 */
function dimmer(sheet: Sheet): Animation | null {
  const had = dims.get(sheet);
  if (had) return had;
  try {
    const a = sheet.animate([{ opacity: 1 }, { opacity: 0 }], { duration: 1000, fill: "both", pseudoElement: "::backdrop" });
    if ((a.effect as KeyframeEffect | null)?.pseudoElement !== "::backdrop") {
      a.cancel();
      return null;
    }
    a.pause();
    a.currentTime = 0;
    dims.set(sheet, a);
    return a;
  } catch {
    return null;
  }
}

/** The backdrop as the sheet's own styles have it again. */
function undim(sheet: Sheet) {
  dims.get(sheet)?.cancel();
  dims.delete(sheet);
}

/** Where a sheet is shown, `at` pixels down from where it stands (up, a little, with the sheet's colour filling the gap under it). */
function show(d: Drag, at: number) {
  const s = d.sheet.style;
  s.transform = at ? `translateY(${at}px)` : "";
  s.boxShadow = at < 0 ? `0 ${-at}px 0 0 var(--color-sheet), var(--shadow-sheet)` : "";
  if (d.dim) d.dim.currentTime = Math.min(1, Math.max(0, at / Math.max(1, d.height))) * 1000;
}

/** Everything this left on a sheet comes off (it closed, or 两清 did). */
function clean(sheet: Sheet) {
  undim(sheet);
  sheet.classList.remove("split-sheet-held", "split-sheet-calm", "split-sheet-flung");
  sheet.style.transform = "";
  sheet.style.boxShadow = "";
}

/** Takes hold of 两清's sheets until the function it returns is called. */
export function holdSheets(): () => void {
  let maybe: Maybe | null = null;
  let drag: Drag | null = null;
  /** a sheet on its way somewhere (springing back, leaving), and what moves it */
  let moving: { sheet: Sheet; d: Drag; m: Moving; out: boolean } | null = null;
  let quietUntil = 0;
  const hooked = new Map<Sheet, () => void>();

  const stopMoving = (sheet?: Sheet): Drag | null => {
    if (!moving || (sheet && moving.sheet !== sheet)) return null;
    const { d, m } = moving;
    moving = null;
    d.at = Math.max(0, m.stop().at);
    return d;
  };

  const begin = (sheet: Sheet, id: number, y: number, t: number, from: Drag | null) => {
    const height = sheet.getBoundingClientRect().height;
    const d: Drag = from ? { ...from, id, height, y0: y - from.at, path: trail() } : { sheet, id, y0: y, at: 0, height, path: trail(), dim: null };
    sheet.classList.add("split-sheet-held");
    sheet.classList.remove("split-sheet-calm");
    d.dim ??= dimmer(sheet);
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
        undim(d.sheet);
        d.dim = null;
        show(d, 0);
        d.sheet.classList.replace("split-sheet-held", "split-sheet-calm");
      },
      true,
    );
    if (!done) moving = { sheet: d.sheet, d, m, out: false };
  };

  /** Off the bottom of the screen, by the sheet's own way out. */
  const out = (d: Drag, speed: number) => {
    const handle = d.sheet.querySelector<HTMLButtonElement>(".ui-sheet-handle");
    d.sheet.classList.add("split-sheet-flung");
    // (past its own height and its shadow's, it's out of sight)
    const to = d.height + window.innerHeight * 0.05;
    const m = leave(d.at, to, speed, (at) => show(d, at));
    moving = { sheet: d.sheet, d, m, out: true };
    quietUntil = 0;
    handle?.click();
    quietUntil = performance.now() + QUIET_MS;
    const going = () => !d.sheet.open || d.sheet.classList.contains("ui-sheet-leaving");
    requestAnimationFrame(() => {
      // (where the backdrop can't be faded by hand, the sheet's own way out fades it)
      if (!d.dim && going()) d.sheet.classList.remove("split-sheet-held");
    });
    // a sheet that steps back instead of closing (one showing a photo goes back to the photos) stays: back up it comes.
    // (Looked at two frames on: React has made the click's change by then, its effects too; 豆包's review, 2026-12-12)
    requestAnimationFrame(() => requestAnimationFrame(() => {
      if (going()) {
        if (!d.dim) d.sheet.classList.remove("split-sheet-held");
        return;
      }
      if (moving?.d === d) {
        d.at = Math.max(0, moving.m.stop().at);
        moving = null;
      }
      d.sheet.classList.remove("split-sheet-flung");
      d.sheet.classList.add("split-sheet-held");
      d.dim ??= dimmer(d.sheet);
      back(d, 0);
    }));
  };

  const end = (t: number, cancelled: boolean) => {
    const d = drag;
    drag = null;
    if (!d) return;
    quietUntil = performance.now() + QUIET_MS;
    const speed = cancelled ? 0 : d.path.speed(t).y;
    if (!cancelled && d.at > 0 && live(d.sheet) && leaves(d.at, speed, d.height)) out(d, speed);
    else back(d, speed);
  };

  /** Where a finger came down, may it drag this sheet? */
  const mayDrag = (sheet: Sheet, target: Element, handle: boolean) => live(sheet) && (handle || (!target.closest(MINE) && atTop(target, sheet)));

  // ---------- fingers: touch events, so a drag can be told from a scroll before the page scrolls ----------
  const onTouchStart = (e: TouchEvent) => {
    const sheet = e.currentTarget as Sheet;
    if (e.touches.length > 1) {
      // a second finger: whatever the first was doing stops here (a sheet in hand goes back)
      if (maybe?.sheet === sheet) maybe = null;
      if (drag?.sheet === sheet) end(e.timeStamp, true);
      return;
    }
    const touch = e.changedTouches[0];
    const target = e.target as Element;
    // (a finger on the page behind the sheet is on its backdrop, which is the dialog's: that's not the sheet)
    const r = sheet.getBoundingClientRect();
    if (target === sheet && (touch.clientY < r.top || touch.clientY > r.bottom || touch.clientX < r.left || touch.clientX > r.right)) return;
    const handle = !!target.closest(".ui-sheet-handle");
    // a sheet springing back is caught where it is, and is in hand at once
    const caught = moving && !moving.out ? stopMoving(sheet) : null;
    if (caught) {
      maybe = null;
      begin(sheet, touch.identifier, touch.clientY, e.timeStamp, caught);
      return;
    }
    maybe = mayDrag(sheet, target, handle) ? { sheet, id: touch.identifier, x: touch.clientX, y: touch.clientY, t: e.timeStamp, handle, held: false } : null;
  };

  const touchOf = (list: TouchList, id: number) => Array.from(list).find((t) => t.identifier === id);

  const onTouchMove = (e: TouchEvent) => {
    if (drag) {
      const touch = touchOf(e.touches, drag.id);
      if (!touch) return;
      if (e.cancelable) e.preventDefault();
      move(touch.clientY, e.timeStamp);
      return;
    }
    const m = maybe;
    if (!m) return;
    const touch = touchOf(e.touches, m.id);
    if (!touch) return;
    const dx = touch.clientX - m.x;
    const dy = touch.clientY - m.y;
    if (!m.handle && !m.held) {
      // held still a while first: a press. Up, or across: a scroll of the list or of a row, not ours
      if (e.timeStamp - m.t > PRESS_MS || dy < 0 || Math.abs(dx) > Math.abs(dy) + 2) {
        maybe = null;
        return;
      }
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
      begin(m.sheet, m.id, m.y, m.t, null);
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
    const handle = target.closest?.(".ui-sheet-handle");
    if (!handle) return;
    // the sheet's own swipe (judged when the finger lifts) gives way to this one, which follows it
    e.stopPropagation();
    const sheet = e.currentTarget as Sheet;
    if (e.pointerType === "touch" || e.button !== 0 || !live(sheet)) return;
    const caught = moving && !moving.out ? stopMoving(sheet) : null;
    try {
      (handle as HTMLElement).setPointerCapture(e.pointerId);
    } catch {
      // (a pointer already gone)
    }
    if (caught) begin(sheet, e.pointerId, e.clientY, e.timeStamp, caught);
    else pointer = { sheet, id: e.pointerId, x: e.clientX, y: e.clientY, t: e.timeStamp, handle: true, held: false };
  };
  const onPointerMove = (e: PointerEvent) => {
    if (drag && drag.id === e.pointerId && e.pointerType !== "touch") return move(e.clientY, e.timeStamp);
    const p = pointer;
    if (!p || p.id !== e.pointerId) return;
    const way = axis(e.clientX - p.x, e.clientY - p.y, SLOP);
    if (!way) return;
    pointer = null;
    if (way === "y") {
      begin(p.sheet, p.id, p.y, p.t, null);
      move(e.clientY, e.timeStamp);
    }
  };
  const onPointerUp = (e: PointerEvent) => {
    if (pointer?.id === e.pointerId) pointer = null;
    // (a pointer the handle lost hold of, the handle gone from under it, is let go of: the sheet goes back)
    if (drag && drag.id === e.pointerId && e.pointerType !== "touch") end(e.timeStamp, e.type !== "pointerup");
  };

  /** The click that ends a drag with a mouse (or the odd phone that sends one): it came from the drag. */
  const onClick = (e: MouseEvent) => {
    if (performance.now() >= quietUntil) return;
    quietUntil = 0;
    e.stopPropagation();
    e.preventDefault();
  };

  const onClosed = (e: Event) => {
    const sheet = e.currentTarget as Sheet;
    if (drag?.sheet === sheet) drag = null;
    if (maybe?.sheet === sheet) maybe = null;
    if (pointer?.sheet === sheet) pointer = null;
    if (moving?.sheet === sheet) {
      moving.m.stop();
      moving = null;
    }
    clean(sheet);
  };

  const hook = (sheet: Sheet) => {
    if (hooked.has(sheet)) return;
    const on: [string, EventListener, AddEventListenerOptions][] = [
      ["touchstart", onTouchStart as EventListener, { passive: true }],
      ["touchmove", onTouchMove as EventListener, { passive: false }],
      ["touchend", onTouchEnd as EventListener, { passive: false }],
      ["touchcancel", onTouchEnd as EventListener, { passive: false }],
      ["pointerdown", onPointerDown as EventListener, { capture: true }],
      ["pointermove", onPointerMove as EventListener, {}],
      ["pointerup", onPointerUp as EventListener, {}],
      ["pointercancel", onPointerUp as EventListener, {}],
      ["lostpointercapture", onPointerUp as EventListener, {}],
      ["click", onClick as EventListener, { capture: true }],
      ["close", onClosed, {}],
    ];
    for (const [type, fn, opts] of on) sheet.addEventListener(type, fn, opts);
    hooked.set(sheet, () => {
      for (const [type, fn, opts] of on) sheet.removeEventListener(type, fn, opts);
      clean(sheet);
    });
  };

  // a sheet's dialog is put straight into the page's body (a portal) when its component mounts
  const look = (nodes: Iterable<Node>) => {
    for (const n of nodes) if (isSheet(n)) hook(n);
  };
  look(document.querySelectorAll("dialog.ui-sheet"));
  const watch = new MutationObserver((records) => {
    for (const r of records) {
      look(r.addedNodes);
      for (const n of r.removedNodes)
        if (isSheet(n) && hooked.has(n)) {
          hooked.get(n)!();
          hooked.delete(n);
        }
    }
  });
  watch.observe(document.body, { childList: true });
  return () => {
    watch.disconnect();
    moving?.m.stop();
    moving = null;
    for (const undo of hooked.values()) undo();
    hooked.clear();
  };
}
