// What a move changed shows when its token lands, not when the server says so: values held back until
// then, and a render when the time comes.
import { useEffect, useRef, useState } from "preact/hooks";
import { serverNow } from "../store";

/**
 * A value as it was until `until` (server time), then as it is: a move's money shows with its
 * decision window. Moves can overlap (a computer team throws while the last team's token is still on
 * its way: it waits 0.9 s, a move plays for 3 or so), and each shows what it changed at its own time:
 * a newer move holds back only what came with it, never the one before, whose time has come. (Each
 * hold is a step: from `at`, `value`, as it was when the next move came; a step never shows before
 * the one before it.) Re-renders when the next is due.
 */
export function useHeld<T>(value: T, until: number): T {
  const st = useRef<{ shown: T; steps: { key: number; at: number; value: T }[] }>({ shown: value, steps: [] });
  const s = st.current;
  const now = serverNow();
  while (s.steps.length && s.steps[0].at <= now) s.shown = s.steps.shift()!.value;
  const last = s.steps[s.steps.length - 1];
  if (until > now) {
    if (last?.key === until) last.value = value;
    else s.steps.push({ key: until, at: Math.max(until, last?.at ?? 0), value });
  }
  // (nothing held now: what's left to come, if anything, ends with the value as it is)
  else if (last) last.value = value;
  else s.shown = value;
  useRerenderAt(s.steps[0]?.at ?? 0);
  return s.shown;
}

/** What something showed while it was up, for the `ms` it takes to leave: the card with a question just answered goes as it
 * was, and never shows the next one (known already, the dice still in the air) on its way out. */
export function useLeaving<T>(now: T, up: boolean, ms: number): T {
  const st = useRef({ last: now, until: 0, up });
  const s = st.current;
  if (up) s.last = now;
  else if (s.up) s.until = serverNow() + ms;
  s.up = up;
  useRerenderAt(s.until);
  return up || serverNow() >= s.until ? now : s.last;
}

/** Re-render at a server time (when a ride's decision window is due back, or its token lands). One
 * that has passed by the time the page gets round to it (a render a few ms before it) re-renders now:
 * otherwise what waited for it would wait for whatever changes next. */
export function useRerenderAt(at: number) {
  const [, tick] = useState(0);
  useEffect(() => {
    if (!at) return;
    const left = at - serverNow();
    const id = window.setTimeout(() => tick((x) => x + 1), Math.max(0, left) + 20);
    return () => clearTimeout(id);
  }, [at]);
}
