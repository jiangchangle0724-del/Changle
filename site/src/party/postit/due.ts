import { useEffect, useRef } from "react";
import type { usePenalty } from "../../games/GameShell";

type Penalty = ReturnType<typeof usePenalty>;

/**
 * A penalty that comes a moment after the words are out, so that they are looked at first. When somebody goes on
 * sooner than that it comes at once, and what they pressed happens after it.
 */
export function useDue(penalty: Penalty) {
  const due = useRef<((then?: () => void) => void) | null>(null);
  useEffect(() => () => void (due.current = null), []);
  return {
    soon(call: Parameters<Penalty["show"]>[0], ms = 1900) {
      const id = window.setTimeout(() => due.current?.(), ms);
      due.current = (then) => {
        window.clearTimeout(id);
        due.current = null;
        penalty.show(call, then);
      };
    },
    /** what a button does that goes on from there */
    on: (to: () => void) => () => (due.current ? due.current(to) : to()),
  };
}
