// How this phone's line to its room is: its round trip (net.ts's pings) and how late the room's frames come
// (clock.ts), so how late it sees what happens there. The room is told, now and then: this phone's punches
// get that much of their wind-up back (engine WINDUP_LEAST_MS). And a slow line says so on the screen
// (Play), or it only feels like a slow game.

/** how late the frames came is taken over this many (two seconds' worth) */
const FRAMES_KEPT = 40;
/** the room is told again when it has changed this much, at most this often */
const CHANGED_MS = 15;
const CHANGED_FPS = 10;
const TOLD_EVERY_MS = 2_000;
/** a line this late is slow (where the room can't give it all back), once it has been for a while; and well again below this */
export const SLOW_MS = 180;
const WELL_MS = 130;
const SLOW_FOR_MS = 2_000;
const WELL_FOR_MS = 4_000;

export interface NetStats {
  /** the quickest round trip lately, ms (0: not known, or no line at all: practice) */
  trip: number;
  /** the latest a frame came lately */
  late: number;
  /** how late this phone sees the room: its trip, and how late frames usually are on top */
  behind: number;
  /** the line's own share of that, to say (a phone slow at its pictures takes the frames in late too, and that's no word on its line) */
  ms: number;
  /** it has been slow for a while (never of a page that's slow at its pictures itself: its pongs wait their turn as well) */
  slow: boolean;
  /** slow only now and then: most of it comes in good time, so its number would say it's quick */
  uneven: boolean;
}

export const NO_LINE: NetStats = { trip: 0, late: 0, behind: 0, ms: 0, slow: false, uneven: false };
/** a page that draws fewer pictures a second than this is what's slow, not its line */
const DRAWS_WELL = 30;

export type Grade = "good" | "fair" | "bad";
/** how good a line is: quick (as good as playing by yourself), fine, or slow; and how a phone keeps up with its pictures (one saving power is held at 30) */
export const gradeLine = (ms: number): Grade => (ms <= 90 ? "good" : ms <= SLOW_MS ? "fair" : "bad");
export const gradePictures = (fps: number): Grade => (fps >= 45 ? "good" : fps >= 25 ? "fair" : "bad");

const at = (sorted: readonly number[], share: number) => (sorted.length ? sorted[Math.min(sorted.length - 1, Math.floor(sorted.length * share))] : 0);

export class LineKeeper {
  private late: number[] = [];
  private stats: NetStats = NO_LINE;
  private usual = 0;
  /** since when it has been slow (or well) without a break */
  private since: { slow: boolean; at: number } | null = null;
  private told: { at: number; behind: number; fps: number; round: number } | null = null;

  /** A new line: what the old one was like says nothing about it. */
  reset(): void {
    this.late = [];
    this.stats = NO_LINE;
    this.usual = 0;
    this.since = this.told = null;
  }

  /** A frame has come `late` ms later than the quickest; `trip`: the round trip as it is now; `fps`: the pictures this page draws a second (0: not counted yet). */
  frame(late: number, trip: number, now: number, fps = 0): NetStats {
    this.late.push(late);
    if (this.late.length > FRAMES_KEPT) this.late.shift();
    const sorted = [...this.late].sort((a, b) => a - b);
    this.usual = at(sorted, 0.5);
    const behind = trip > 0 ? Math.round(trip + this.usual) : 0;
    const struggling = fps > 0 && fps < DRAWS_WELL;
    const ms = struggling ? Math.round(trip) : behind;
    // (every tenth frame this much later than the quickest is a bad line too, however short its trip)
    const worst = struggling || !trip ? 0 : Math.max(behind, trip + at(sorted, 0.9));
    const slow = this.stats.slow ? worst > WELL_MS : worst > SLOW_MS;
    if (slow === this.stats.slow) this.since = null;
    else if (this.since?.slow !== slow) this.since = { slow, at: now };
    const turned = this.since && now - this.since.at >= (slow ? SLOW_FOR_MS : WELL_FOR_MS);
    if (turned) this.since = null;
    const said = turned ? slow : this.stats.slow;
    this.stats = { trip, late: at(sorted, 1), behind, ms, slow: said, uneven: said && ms < WELL_MS };
    return this.stats;
  }

  /** What to tell the room of it now, if it's time to (`round`: the one that's on, told of from its start). */
  word(now: number, round: number, fps: number): { behind: number; trip: number; late: number; fps: number } | null {
    const { trip, behind } = this.stats;
    const told = this.told;
    if (!trip) return null;
    if (told && told.round === round && (now - told.at < TOLD_EVERY_MS || (Math.abs(told.behind - behind) < CHANGED_MS && Math.abs(told.fps - fps) < CHANGED_FPS))) return null;
    this.told = { at: now, behind, fps, round };
    return { behind, trip: Math.round(trip), late: Math.round(this.usual), fps };
  }
}

let fps = 0;
/** how many pictures a second this page draws lately, while it's counted (0: it isn't, or not known yet) */
export const picturesASecond = (): number => fps;

/** Count them, by the browser's own word on each; returns how to stop. */
export function countPictures(): () => void {
  let frame = 0;
  let count = 0;
  let since = 0;
  const draw = (time: number) => {
    frame = requestAnimationFrame(draw);
    if (!since || time - since > 3_000) {
      since = time;
      count = 0;
      return;
    }
    count++;
    if (time - since >= 1_000) {
      fps = Math.round((count * 1_000) / (time - since));
      since = time;
      count = 0;
    }
  };
  frame = requestAnimationFrame(draw);
  return () => {
    cancelAnimationFrame(frame);
    fps = 0;
  };
}
