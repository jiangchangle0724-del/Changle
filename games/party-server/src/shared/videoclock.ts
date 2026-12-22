// Where a playing video's 0:00 is, worked out from looks at its player's clock. YouTube's player hands
// its page a copy of the clock a few times a second (less often when the device is busy), so between
// copies a look reads too early a time and puts 0:00 too late; never too early. So the earliest 0:00 of
// the last few seconds is the true one, and what's left is telling a stale copy from a video that has
// really jumped.

/** Looks are kept this long (ms). */
const KEEP_MS = 3000;
/** They're put together by the tenth of a second: the earliest of each. */
const PART_MS = 100;
/** A jump: 0:00 is somewhere else by more than this. */
const JUMP_MS = 250;
/** No copy is this old, however busy the device: if every look for this long says later, it is later. */
const STALE_MS = 1000;

export class VideoClock {
  private parts: { from: number; to: number; zero: number }[] = [];

  /** Forget it all (another video, a pause, a stop to load). */
  reset() {
    this.parts = [];
  }

  /** One look: the time now (ms) and what the player says (seconds into the video). */
  look(now: number, seconds: number) {
    const zero = now - seconds * 1000;
    // further into the video than any look lately allows: it was moved on; those looks are of another start
    if (this.parts.length && zero < earliest(this.parts) - JUMP_MS) this.parts = [];
    const parts = this.parts;
    const last = parts[parts.length - 1];
    if (last && now - last.from < PART_MS) {
      last.to = now;
      last.zero = Math.min(last.zero, zero);
    } else parts.push({ from: now, to: now, zero });
    while (parts.length && now - parts[0]!.from > KEEP_MS) parts.shift();
    // it stopped for a moment, or was moved back: everything lately says later than what came before
    const lately = parts.findIndex((p) => now - p.from <= STALE_MS);
    if (lately > 0 && earliest(parts.slice(lately)) > earliest(parts.slice(0, lately)) + JUMP_MS) parts.splice(0, lately);
  }

  /** When the video's 0:00 was, on the clock the looks were made by; null until `spanMs` of looking. */
  zero(spanMs: number): number | null {
    const p = this.parts;
    if (!p.length || p[p.length - 1]!.to - p[0]!.from < spanMs) return null;
    return earliest(p);
  }
}

const earliest = (parts: readonly { zero: number }[]) => parts.reduce((z, p) => Math.min(z, p.zero), Infinity);
