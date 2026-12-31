/**
 * 趁热打铁: how many pictures a second a phone draws, and with how many points each. Found out while it plays, from how evenly
 * the pictures come, two thirds of a second at a time. One in five late, twice running: fewer points. None late for a while: more
 * again. One that comes late by itself (a sound being unpacked, a message coming in) says nothing: each of those used to take
 * some of the points away for good, and after a few minutes a new iPhone drew with half of them (Steve, 2026-12-31).
 * If fewer points don't help (low-power mode, or the phone can't do more): thirty a second, evenly, and its points back.
 * A phone that does nothing but draw has no time for a finger, or for what the others send.
 */
const LESS = 0.84;
const LEAST = 0.42;
/** pictures looked at together: so many, or what comes in this many ms */
const LOOK = 40;
const SPAN = 700;
/** looks without a late picture before it tries more points: three times as long after every time that was too many */
const PATIENCE = 6;
const MOST = 240;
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

  /** how much of the time between two pictures the drawing itself takes (0 to 1) */
  private busy = 0;
  private slow = false;
  /** ms from one picture to the next, since the last look, and what they come to */
  private times: number[] = [];
  private span = 0;
  /** pictures not looked at: right after a change they tell of the change itself */
  private pass = 30;
  private bad = 0;
  private good = 0;
  private patience = PATIENCE;
  /** looks since it last tried more points */
  private risen = 99;
  /** how late it was before it last took points away, how often that didn't help, and how many points it had then */
  private load = 0;
  private useless = 0;
  private had = 1;

  private since = 0;
  private again = AGAIN;
  private back = 1e9;
  private probe = 0;
  private sum = 0;
  /** pictures so far: in the first seconds one look is enough to take points away (they come back by themselves) */
  private drawn = 0;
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
    this.back++;
    this.drawn++;
    if (this.probe) {
      this.sum += ms;
      if (!--this.probe && this.sum / PROBE < 20 && this.busy < 0.7) {
        this.half = false;
        this.back = 0;
      }
      return;
    }
    const slow = this.thirty(rest);
    if (this.slow !== slow) {
      this.slow = slow;
      this.busy = 0;
      this.load = 0;
      this.useless = 0;
      this.afresh(8);
    }
    if (this.half && !rest && ++this.since > this.again) {
      this.since = 0;
      this.probe = PROBE;
      this.sum = 0;
      return;
    }
    if (this.pass) {
      this.pass--;
      return;
    }
    this.times.push(ms);
    this.span += ms;
    // (right after a try it wants to know soon)
    const n = this.risen ? LOOK : LOOK / 2;
    if (this.times.length >= n || (this.span > SPAN && this.times.length > 9)) this.look(slow, rest);
  }

  private afresh(pass: number) {
    this.times = [];
    this.span = 0;
    this.pass = pass;
    this.bad = 0;
    this.good = 0;
  }
  private take(quality: number) {
    this.afresh(8);
    if (quality === this.quality) return;
    this.quality = quality;
    this.onPoints();
  }

  private look(slow: boolean, rest: boolean) {
    const { times, busy } = this;
    const mean = this.span / times.length;
    const late = slow ? 40 : 21;
    const share = times.filter((t) => t > late).length / times.length;
    this.times = [];
    this.span = 0;
    this.risen++;
    if (share > 0.2 || busy > 0.85) {
      this.good = 0;
      const far = mean > 45;
      if (++this.bad < (far || this.risen < 3 || this.drawn < 300 ? 1 : 2)) return;
      // (it was too many: it waits longer before it tries again)
      if (this.risen < 4) this.patience = Math.min(MOST, this.patience * 3);
      const load = Math.max(mean / late, busy / 0.85);
      if (this.load && load > this.load * 0.93) this.useless++;
      else {
        this.useless = 0;
        this.had = this.quality;
      }
      this.load = load;
      if (!slow && (this.useless > 1 || this.quality <= LEAST)) {
        // fewer points didn't help: it is something else
        this.half = true;
        this.since = 0;
        this.again = this.back < 1200 ? Math.min(3600, this.again * 2) : AGAIN;
        this.load = 0;
        this.take(this.useless > 1 ? this.had : this.quality);
        this.useless = 0;
        return;
      }
      this.take(Math.max(LEAST, this.quality * (far ? LESS * LESS : LESS)));
    } else if (share < 0.04 && busy < 0.7) {
      this.bad = 0;
      if (this.quality < 1 && (!rest || this.half) && ++this.good >= this.patience) {
        this.risen = 0;
        this.load = 0;
        this.useless = 0;
        this.take(Math.min(1, this.quality / LESS));
      }
    } else this.bad = 0;
  }
}
