// What lets a finger or the pointer run along a chart (pace.tsx, WorthDetails.tsx, Coming.tsx): a finger holds it from
// where it comes down until it is lifted, wherever it goes; the pointer only has to be over it.
import type { TargetedPointerEvent } from "preact";
import { useRef } from "preact/hooks";

/** The chart's own pointer events. `pick`: where across the page it has run to; `stop`: it was let go. */
export function useRun(pick: (clientX: number) => void, stop: () => void) {
  const held = useRef<number | null>(null);
  const release = (event: TargetedPointerEvent<HTMLElement>): void => {
    if (held.current !== event.pointerId) return;
    held.current = null;
    stop();
  };
  return {
    onPointerDown(event: TargetedPointerEvent<HTMLElement>) {
      if (!event.isPrimary || event.button !== 0) return;
      held.current = event.pointerId;
      event.currentTarget.setPointerCapture(event.pointerId);
      pick(event.clientX);
    },
    onPointerMove(event: TargetedPointerEvent<HTMLElement>) {
      if (held.current === event.pointerId || event.pointerType === "mouse") pick(event.clientX);
    },
    onPointerUp: release,
    onPointerCancel: release,
    onLostPointerCapture: release,
    onPointerLeave(event: TargetedPointerEvent<HTMLElement>) {
      if (held.current === null && event.pointerType === "mouse") stop();
    },
  };
}
