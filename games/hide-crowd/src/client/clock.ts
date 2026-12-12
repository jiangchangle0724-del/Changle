// The room's clock, as far as a screen can tell it from the frames it gets.
//
// Every frame carries the room's time. Frames are held up on the way by different amounts, so the
// quickest one lately is the truest reading of how far the room's clock is from this device's, and
// each frame is then placed by when the room made it, not when it came (Room.tsx, predict.ts): a
// frame held up 40 ms is drawn as 40 ms old, and the crowd moves on evenly.

/** the quickest frame is looked for among this many (two seconds' worth) */
const FRAMES_KEPT = 40;
/** a frame this much later than the quickest is taken as made this long ago, no more */
export const LATE_MAX_MS = 250;
/**
 * When the quickest frame drops out of the window and the next quickest was slower, the reading only
 * slips towards it this much a frame (10 ms a second): taken at once, every body on the screen was
 * put back by the difference in one go (a second opinion from GPT, 2026-12-12).
 */
const SLIP_MS = 0.5;
/** but a reading this far off is no slower line, it's the device's clock put forward: taken at once */
const JUMP_MS = 150;

export interface FrameClock {
  readings: number[];
  /** the room's clock less this device's, as best known (null before the first frame) */
  offset: number | null;
}

export const newFrameClock = (): FrameClock => ({ readings: [], offset: null });

/** A new line to the room (a reconnection): what the old one said about the trip no longer holds. */
export function resetFrameClock(clock: FrameClock): void {
  clock.readings.length = 0;
  clock.offset = null;
}

/**
 * Take a frame's reading (`frameNow`: the room's time on it; `receivedAt`: this device's time as it
 * came) and say when the frame was made, on this device's clock: never after it came, and never more
 * than LATE_MAX_MS before.
 */
export function placeFrame(clock: FrameClock, frameNow: number, receivedAt: number): number {
  clock.readings.push(frameNow - receivedAt);
  if (clock.readings.length > FRAMES_KEPT) clock.readings.shift();
  const quickest = Math.max(...clock.readings);
  if (clock.offset === null || quickest >= clock.offset || clock.offset - quickest > JUMP_MS) clock.offset = quickest;
  else clock.offset = Math.max(quickest, clock.offset - SLIP_MS);
  return Math.max(receivedAt - LATE_MAX_MS, Math.min(receivedAt, frameNow - clock.offset));
}
