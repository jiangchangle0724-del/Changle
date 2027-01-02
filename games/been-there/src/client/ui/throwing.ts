// The moment this phone threw its dice (a tap, or a shake), before the server has answered: the dice
// start tumbling on the board at once, so the tap is felt in the same frame, not a round trip later.
// And before that, the finger down on the button: the dice are in the hand, and rattle there for as long as it stays.
import { useEffect, useRef, useState } from "preact/hooks";
import { buzz } from "../controls";
import { sfx } from "../sound";

/** How long the dice tumble waiting for the server before giving up (a lost connection). */
const WAIT = 1500;

let at = -Infinity;
const subs = new Set<() => void>();

export function startThrow() {
  at = performance.now();
  grip = false;
  for (const f of subs) f();
}

let grip = false;
function hold(on: boolean) {
  if (grip === on) return;
  grip = on;
  for (const f of subs) f();
}
/** Whether the dice are in the hand: a finger is down on the throw button. */
export function useGrip(): boolean {
  useLooks();
  return grip;
}
function useLooks() {
  const [, tick] = useState(0);
  useEffect(() => {
    const f = () => tick((n) => n + 1);
    subs.add(f);
    return () => void subs.delete(f);
  }, []);
  return tick;
}

/** In the hand this long, the dice rattle; and again so often (ms). */
const RATTLE = { after: 170, every: 185 };
/** Held this long, it's been felt (ui/Decision.tsx: nobody has to be told any more). */
export const LONG = 350;
/**
 * The throw button's finger: `down` for its `onPointerDown`, `tap` for its click. Down: the dice are in the hand, this very
 * frame. They rattle till it lifts, and the click that comes of that throws them (`roll`; here, if none comes: a long press
 * on some phones, 400 ms on Android; a button that has moved on meanwhile). Lifted off the button, or taken away by the browser: they're put down again, whatever click an iPhone
 * makes of it (the switch under the button, common.tsx HapticBtn, goes over when a finger slides across it).
 */
export function useHold(roll: () => void, held?: () => void): { down: (e: PointerEvent) => void; tap: () => void } {
  const latest = useRef({ roll, held });
  latest.current = { roll, held };
  const end = useRef<(() => void) | null>(null);
  /** When they were last put down. */
  const put = useRef(-Infinity);
  useEffect(
    () => () => {
      end.current?.();
      hold(false);
    },
    [],
  );
  const down = (e: PointerEvent) => {
    const button = e.currentTarget as HTMLElement;
    if (!e.isPrimary || e.button > 0 || button.classList.contains("off")) return;
    end.current?.();
    put.current = -Infinity;
    // (where the button is now: one that moves on under a finger that doesn't hasn't been slid off)
    const was = button.getBoundingClientRect();
    const since = performance.now();
    hold(true);
    let n = 0;
    const shake = () => {
      sfx.rattle(n++);
      buzz(8);
      timer = window.setTimeout(shake, RATTLE.every);
    };
    let timer = window.setTimeout(shake, RATTLE.after);
    const up = (ev: PointerEvent) => {
      if (ev.pointerId !== e.pointerId) return;
      end.current?.();
      const lifted = ev.type === "pointerup";
      const on = lifted && [was, button.getBoundingClientRect()].some((r) => ev.clientX > r.left && ev.clientX < r.right && ev.clientY > r.top && ev.clientY < r.bottom);
      if (performance.now() - since > LONG) latest.current.held?.();
      if (!on) {
        if (lifted) put.current = performance.now();
        return hold(false);
      }
      // (down on it and up on it is a throw, whatever became of the click)
      window.setTimeout(() => {
        if (at >= since) return;
        if (button.isConnected && !button.classList.contains("off")) latest.current.roll();
        else hold(false);
      }, 140);
    };
    end.current = () => {
      clearTimeout(timer);
      removeEventListener("pointerup", up, true);
      removeEventListener("pointercancel", up, true);
      end.current = null;
    };
    addEventListener("pointerup", up, true);
    addEventListener("pointercancel", up, true);
  };
  return { down, tap: () => void (performance.now() - put.current > 400 && latest.current.roll()) };
}

/** When this phone last threw (this page's clock; -Infinity: never): one throw from the next. */
export const thrownAt = () => at;
/** Whether the throw that comes now was in this phone's hand a moment ago. */
export const inHandLately = () => performance.now() - at < WAIT;

/** Whether this phone's dice are in the air, the server not having answered yet. */
export function useThrowing(): boolean {
  const tick = useLooks();
  const age = performance.now() - at;
  useEffect(() => {
    if (age >= WAIT) return;
    const id = window.setTimeout(() => tick((n) => n + 1), WAIT - age + 20);
    return () => clearTimeout(id);
  }, [at]);
  return age < WAIT;
}
