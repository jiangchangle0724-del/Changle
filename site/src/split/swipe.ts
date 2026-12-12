/**
 * Where an expense's row is, slid aside under a finger (SwipeRow.tsx): plain numbers, tested
 * without a page (tests/split-swipe.test.ts). A row stands at 0; open, it stands at -width (the
 * width of what is behind it), its buttons in sight.
 */
import { banded, leaves } from "./gesture";

/** Where a row dragged to `offset` is shown: where the finger has it between open and closed, rubber past either. */
export function shownAt(offset: number, width: number): number {
  return width > 0 ? banded(offset, -width, 0, width) : 0;
}

/**
 * Let go at `offset` going `speed` (pixels a millisecond, toward the end above zero): where it
 * rests. Thrown toward the start it opens, from anywhere; thrown back it closes; put down, it goes
 * to whichever it's heading nearer to.
 */
export function restAt(offset: number, speed: number, width: number): number {
  if (width <= 0) return 0;
  return leaves(-offset, -speed, width) ? -width : 0;
}
