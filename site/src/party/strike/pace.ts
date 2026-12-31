/**
 * 趁热打铁: how many pictures a second a phone draws, and with how many points each. Found out while it plays: a phone that
 * can't keep up with sixty gets fewer points; if that doesn't help (low-power mode, or it can't do more), thirty, evenly,
 * and its points back bit by bit. A phone that does nothing but draw has no time for a finger, or for what the others send.
 */
const LESS = 0.84;
const LEAST = 0.42;
/** pictures drawn as quick as they come, every ten seconds, to see whether thirty was only for a while */
const PROBE = 24;
const AGAIN = 300;

export class Pace {
  /** how much of the screen's width and height in points (0 to 1) */
  quality = 1;
  /** thirty pictures a second is what this phone gets */
  half = false;
  /** left as it is (the pictures for the site are taken so) */
  off = false;
  /** ms from one picture to the next, and how much of that the drawing itself takes (0 to 1) */
  private avg = 16;
  private busy = 0;
  private slow = false;
  private climb = false;
  private n = 0;
  private base = 0;
  private miss = 0;
  private since = 0;
  private probe = 0;
  private sum = 0;
  private readonly onPoints: () => void;

  constructor(onPoints: () => void) {
    this.onPoints = onPoints;
  }

  /** Time for the next picture, `ms` after the last? `rest`: nobody looks that closely now, thirty a second will do. */
  due(ms: number, rest: boolean) {
    return ms > (this.thirty(rest) ? 24 : 0);
  }
  private thirty(rest: boolean) {
    return rest || (this.half && !this.probe);
  }

  /** A picture was drawn `ms` after the one before, and took `took` ms. */
  drew(ms: number, took: number, rest: boolean) {
    // (longer than that and the page was away, or the phone stood still for something else)
    if (this.off || ms >= 200) return;
    this.busy += (Math.min(1, took / ms) - this.busy) * 0.06;
    if (this.probe) {
      this.sum += ms;
      if (!--this.probe && this.sum / PROBE < 20 && this.busy < 0.7) this.half = false;
      return;
    }
    const slow = this.thirty(rest);
    if (this.slow !== slow) Object.assign(this, { slow, avg: slow ? 33 : 16, busy: 0, n: 0, base: 0, miss: 0 });
    if (this.half && !rest && ++this.since > AGAIN) Object.assign(this, { since: 0, probe: PROBE, sum: 0 });
    this.avg += (ms - this.avg) * 0.06;
    const far = this.avg > 45;
    if (++this.n < (far ? 20 : 45)) return;
    const late = this.avg > (slow ? 40 : 21) || this.busy > 0.85;
    if (late && !slow && this.base && this.avg > this.base * 0.9 && ++this.miss > 2) {
      Object.assign(this, { half: true, climb: true, since: 0 });
      return;
    }
    if (late) this.climb = false;
    const to = late ? Math.max(LEAST, this.quality * (far ? LESS * LESS : LESS)) : slow && this.climb ? Math.min(1, this.quality / LESS) : this.quality;
    if (to === this.quality) return;
    this.base = this.avg;
    this.n = 0;
    this.quality = to;
    this.onPoints();
  }
}
