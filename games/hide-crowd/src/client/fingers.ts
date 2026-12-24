// The thumbs on the glass: a finger is followed by the browser's touch events, a mouse or a pen by its
// pointer events.
//
// Fingers used to be followed by pointer events too. But with several on the glass, once Chromium has taken
// one of them for a swipe it can stop sending the page pointer events for good: the stick and the fist went
// dead together until the page was loaded again, while its other buttons still answered (three fingers
// pressing at random, tests/e2e/fingers.spec.ts, killed them within fifty goes; 抓紧了 met it first,
// games/hang-on/src/pad/controls.ts). Touch events go on coming, and each one lists every finger there is,
// so a lift nobody heard is made good at the next touch instead of leaving a stick held.
//
// A finger belongs to what it landed on, but it's followed from here: a thumb that never left the glass
// while the controls went away and came back (a hiccup of the line, the next stage) goes on walking.
//
// Where a finger is, is said in the round's picture, which may lie on its side in the page (turned.ts).
import { boxOf, inPicture, type At } from "./turned";

export type { At };

/** What follows one finger at a time: a stick. */
export interface Hold {
  /** a finger is on it. `from`: where it landed; `again`: it was on the stick before, and never left the glass */
  down(at: At, from: At, again: boolean): void;
  move(at: At): void;
  up(): void;
}

interface Finger extends At {
  from: At;
  target: EventTarget | null;
  /** a stick had it (the last one, if its controls have come and gone) */
  held: boolean;
}

interface Follower {
  el: HTMLElement;
  hold: Hold;
  /** the finger it follows (the browser's number for it), or the mouse or pen ("p1"); null: nobody's */
  id: number | string | null;
}

const glass = new Map<number, Finger>();
const followers = new Set<Follower>();
const heardAlready = new WeakSet<Event>();
const STARTS_ELSEWHERE = "button, a, input, select, textarea, label, summary";

const touchy = () => typeof window !== "undefined" && "ontouchstart" in window;
/** A finger's pointer event, where its touch events tell the same (and tell it always). */
export const byTouch = (event: PointerEvent): boolean => event.pointerType === "touch" && touchy();

function lift(id: number | string): void {
  if (typeof id === "number") glass.delete(id);
  for (const follower of followers)
    if (follower.id === id) {
      follower.id = null;
      follower.hold.up();
    }
}

function heard(event: Event): void {
  if (heardAlready.has(event)) return;
  heardAlready.add(event);
  const { touches, changedTouches, type } = event as TouchEvent;
  const here = new Set(Array.from(touches, (touch) => touch.identifier));
  for (const id of [...glass.keys()]) if (!here.has(id)) lift(id);
  if (type !== "touchstart" && type !== "touchmove") return;
  for (const touch of Array.from(changedTouches)) {
    const id = touch.identifier;
    const at = inPicture(touch.clientX, touch.clientY);
    if (type === "touchstart") {
      glass.set(id, { ...at, from: at, target: touch.target, held: false });
      // (its events go to what it landed on even once that's off the page, where nothing else hears them)
      for (const name of ["touchmove", "touchend", "touchcancel"]) touch.target.addEventListener(name, heard, { passive: true });
      for (const follower of followers) if (follower.id === null && follower.el.contains(touch.target as Node)) take(follower, id, false);
    } else {
      const finger = glass.get(id);
      if (finger) Object.assign(finger, at);
      for (const follower of followers) if (follower.id === id) follower.hold.move(at);
    }
  }
}

function take(follower: Follower, id: number, again: boolean): void {
  const finger = glass.get(id)!;
  finger.held = true;
  follower.id = id;
  follower.hold.down({ x: finger.x, y: finger.y }, finger.from, again);
}

let listening = false;
/** Follow every finger from here on (the page's start; again does nothing). */
export function watchFingers(): void {
  if (listening || typeof window === "undefined") return;
  listening = true;
  for (const name of ["touchstart", "touchmove", "touchend", "touchcancel"]) window.addEventListener(name, heard, { capture: true, passive: true });
}

/**
 * One finger at a time on `el`: the first there has it until it's lifted, wherever that is. A finger that
 * was already on the glass there (on the stick these controls stand in for, or waiting for them to come
 * up) has it at once. `drop` forgets whoever has it; `stop` ends it all.
 */
export function holdOn(el: HTMLElement, hold: Hold): { drop: () => void; stop: () => void } {
  watchFingers();
  const follower: Follower = { el, hold, id: null };
  const down = (event: PointerEvent) => {
    if (byTouch(event) || typeof follower.id === "number") return;
    follower.id = `p${event.pointerId}`;
    try {
      el.setPointerCapture(event.pointerId);
    } catch {
      // (a pointer the browser has already let go of: it still answers while it's over the stick)
    }
    const at = inPicture(event.clientX, event.clientY);
    hold.down(at, at, false);
  };
  const move = (event: PointerEvent) => follower.id === `p${event.pointerId}` && hold.move(inPicture(event.clientX, event.clientY));
  const up = (event: PointerEvent) => follower.id === `p${event.pointerId}` && lift(follower.id);
  el.addEventListener("pointerdown", down);
  el.addEventListener("pointermove", move);
  el.addEventListener("lostpointercapture", up);
  for (const name of ["pointerup", "pointercancel"] as const) window.addEventListener(name, up, true);
  followers.add(follower);
  const box = boxOf(el);
  for (const [id, finger] of glass) {
    const { x, y } = finger.from;
    const there = x >= box.left && x <= box.right && y >= box.top && y <= box.bottom;
    const free = ![...followers].some((other) => other.id === id);
    if (free && (finger.held || (there && !(finger.target as Element | null)?.closest?.(STARTS_ELSEWHERE)))) {
      take(follower, id, finger.held);
      break;
    }
  }
  return {
    drop: () => {
      const finger = typeof follower.id === "number" ? glass.get(follower.id) : undefined;
      if (finger) finger.held = false;
      follower.id = null;
    },
    stop: () => {
      el.removeEventListener("pointerdown", down);
      el.removeEventListener("pointermove", move);
      el.removeEventListener("lostpointercapture", up);
      for (const name of ["pointerup", "pointercancel"] as const) window.removeEventListener(name, up, true);
      followers.delete(follower);
    }
  };
}

/**
 * A button that acts as a thumb lands on it, not as it lifts (spread on the button). A keyboard's or a
 * screen reader's click counts; a finger's or a mouse's own click doesn't come again.
 */
export const onPress = (act: () => void) => ({
  "data-press": "",
  onTouchStart: () => act(),
  onPointerDown: (event: PointerEvent) => {
    event.preventDefault();
    if (!byTouch(event)) act();
  },
  onClick: (event: MouseEvent) => {
    if (event.detail === 0) act();
  }
});

/** how far from where it landed a finger may lift and still have tapped (px) */
const SLOP = 24;
/** how long this browser's own click is waited for, and how long after ours one of its own is not another (ms) */
const GRACE_MS = 60;
const ECHO_MS = 350;
const buttonOf = (target: EventTarget | null) => (target as Element | null)?.closest?.<HTMLElement>("button, a[href], label, summary") ?? null;

/**
 * Phones give a click to the first finger only: with a thumb on the stick, the other one's tap on the menu
 * did nothing. A later finger that lands on a button and lifts from it clicks it here. (From 抓紧了,
 * games/hang-on/src/ui/second-finger.ts; what acts as it's pressed, above, has had its press already.)
 */
export function secondFinger(root: Document = document): void {
  const down = new Map<number, { el: HTMLElement; x: number; y: number }>();
  let echo: { el: HTMLElement; until: number } | null = null;
  root.addEventListener(
    "touchstart",
    (event) => {
      if (event.defaultPrevented) return;
      for (const touch of Array.from(event.changedTouches)) {
        const el = event.touches.length > 1 ? buttonOf(touch.target) : null;
        if (el && !el.hasAttribute("data-press")) down.set(touch.identifier, { el, x: touch.clientX, y: touch.clientY });
        else down.delete(touch.identifier);
      }
    },
    { passive: true }
  );
  root.addEventListener("touchcancel", (event) => Array.from(event.changedTouches).forEach((touch) => down.delete(touch.identifier)), { capture: true, passive: true });
  root.addEventListener(
    "touchend",
    (event) => {
      for (const touch of Array.from(event.changedTouches)) {
        const tap = down.get(touch.identifier);
        if (!down.delete(touch.identifier) || !tap) continue;
        if (Math.hypot(touch.clientX - tap.x, touch.clientY - tap.y) > SLOP || buttonOf(root.elementFromPoint(touch.clientX, touch.clientY)) !== tap.el) continue;
        let own = false;
        const saw = (click: MouseEvent) => {
          if (click.isTrusted && tap.el.contains(click.target as Node)) own = true;
        };
        root.addEventListener("click", saw, true);
        window.setTimeout(() => {
          root.removeEventListener("click", saw, true);
          if (own || !tap.el.isConnected) return;
          echo = { el: tap.el, until: performance.now() + ECHO_MS };
          tap.el.click();
        }, GRACE_MS);
      }
    },
    { capture: true, passive: true }
  );
  root.addEventListener(
    "click",
    (click) => {
      if (!click.isTrusted || !echo || performance.now() > echo.until || !echo.el.contains(click.target as Node)) return;
      echo = null;
      click.stopImmediatePropagation();
      click.preventDefault();
    },
    true
  );
}
