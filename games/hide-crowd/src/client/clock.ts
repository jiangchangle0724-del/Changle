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
 * than LATE_MAX_MS before. `counts`: false for one that's only to be placed, by what's known already.
 */
export function placeFrame(clock: FrameClock, frameNow: number, receivedAt: number, counts = true): number {
  if (counts || clock.offset === null) read(clock, frameNow - receivedAt);
  return Math.max(receivedAt - LATE_MAX_MS, Math.min(receivedAt, frameNow - clock.offset!));
}

function read(clock: FrameClock, reading: number): void {
  clock.readings.push(reading);
  if (clock.readings.length > FRAMES_KEPT) clock.readings.shift();
  const quickest = Math.max(...clock.readings);
  if (clock.offset === null || quickest >= clock.offset || clock.offset - quickest > JUMP_MS) clock.offset = quickest;
  else clock.offset = Math.max(quickest, clock.offset - SLIP_MS);
}

/** When a frame was made, on this device's clock. */
export interface Placed {
  /** as its own time has it: everyone else is drawn on from then */
  madeAt: number;
  /** as the sticks it had heard have it: this phone's own body is drawn on from then (predict.ts) */
  heardAt: number;
}

/**
 * The room's clock, read twice over. A punch's own frame is sent the moment it's made (GameView.off), so the
 * quickest frames tell the room's true time. Its beat runs on a timer, and on a busy host that comes a
 * steady while after its time (27 ms in two rooms of twelve, 2026-12-23): the step is dated when it was
 * due, but by then the room had heard that much more of the stick. Read by the true clock, a phone gave its
 * own body that bit of the stick twice over, and was put back a little at every start, stop and turn.
 */
export class RoomClock {
  private readonly all = newFrameClock();
  private readonly beat = newFrameClock();

  /** the room's clock less this device's (0 before the first frame) */
  get offset(): number {
    return this.all.offset ?? 0;
  }

  reset(): void {
    resetFrameClock(this.all);
    resetFrameClock(this.beat);
  }

  /** `beat`: it's one of a round's own steps (not a punch's between two of them, nor the lobby's, sent as something happens). */
  place(frameNow: number, receivedAt: number, beat: boolean): Placed {
    const madeAt = placeFrame(this.all, frameNow, receivedAt);
    return { madeAt, heardAt: beat || this.beat.offset !== null ? placeFrame(this.beat, frameNow, receivedAt, beat) : madeAt };
  }
}
