// How smoothly the 3D board runs on the device it's on. Nobody can measure Steve's iPhone from here,
// and "it lags" doesn't say whether the phone is held to 30 frames a second (saving its battery), the
// drawing is too much for it, or the script is. So the layer counts, as it plays: how long each frame
// took to come after a drawn one (on a move, and the rest of the time), how long after one it held
// back (the browser's own pace), and the script's share. Summed up in a line whose numbers are rounded
// to a few steps, so that phones that run alike say the same thing, and told to the server once or
// twice a visit like a problem (report.ts, kind "frames"; nothing personal in it).

export type FramePhase = "ride" | "else";

/** Upper bounds of the bins a gap between frames is counted in, ms; one more bin holds the rest. */
export const BINS = [12, 20, 25, 38, 45, 60, 100] as const;

/** The steps a gap is rounded to in the line (ms): whole and half frames of the screens there are. */
const GAPS = [8, 11, 17, 25, 33, 42, 50, 67, 83, 100, 133, 167, 200, 250, 333, 500] as const;
const SCRIPT = [1, 2, 3, 4, 6, 8, 12, 16, 24, 33, 50] as const;
const SHARE = [0, 2, 5, 10, 20, 30, 50, 70, 90] as const;
/** The paces a browser calls a page at (frames a second). */
const PACES = [120, 90, 60, 30] as const;

const nearest = (x: number, steps: readonly number[]) => steps.reduce((best, s) => (Math.abs(s - x) < Math.abs(best - x) ? s : best), steps[0]!);

/** The latest `size` of a run of numbers, with how many there were and the biggest. */
class Run {
  n = 0;
  max = 0;
  readonly bins = new Array<number>(BINS.length + 1).fill(0);
  private readonly kept: Float32Array;
  constructor(size = 2048) {
    this.kept = new Float32Array(size);
  }
  add(x: number) {
    this.kept[this.n % this.kept.length] = x;
    this.n++;
    if (x > this.max) this.max = x;
    let b = 0;
    while (b < BINS.length && x >= BINS[b]!) b++;
    this.bins[b]!++;
  }
  /** The value `p` of the way up the kept ones (0.5: the middle one); 0 with none. */
  at(p: number): number {
    const m = Math.min(this.n, this.kept.length);
    if (!m) return 0;
    const sorted = Array.from(this.kept.subarray(0, m)).sort((a, b) => a - b);
    return sorted[Math.min(m - 1, Math.floor(p * m))]!;
  }
  /** The share of the kept ones over `x`, 0 to 1. */
  over(x: number): number {
    const m = Math.min(this.n, this.kept.length);
    if (!m) return 0;
    let c = 0;
    for (let i = 0; i < m; i++) if (this.kept[i]! > x) c++;
    return c / m;
  }
}

export interface FrameSummary {
  /** The line, its numbers rounded to steps: the same from phones that run alike. */
  msg: string;
  /** The numbers as counted (four lines). */
  detail: string;
  /** The longest wait for a frame on a move, ms. */
  worst: number;
}

export class FrameLog {
  private readonly ride = new Run();
  private readonly rest = new Run();
  private readonly held = new Run(512);
  private readonly script = new Run();

  /**
   * A frame came `gap` ms after the one before, which was drawn (`drew`) or held back, and took `ms`
   * of script. `phase`: whether a move is playing.
   */
  add(phase: FramePhase, gap: number, drew: boolean, ms: number) {
    if (!(gap > 0) || !Number.isFinite(gap)) return;
    if (!drew) {
      this.held.add(gap);
      return;
    }
    (phase === "ride" ? this.ride : this.rest).add(gap);
    if (ms >= 0 && Number.isFinite(ms)) this.script.add(ms);
  }

  /** Frames counted after a drawn one, in all; and those of them on a move. */
  get frames() {
    return this.ride.n + this.rest.n;
  }
  get rides() {
    return this.ride.n;
  }

  /**
   * The pace the browser calls this page at, frames a second: from the frames that followed one the
   * layer held back, where there are enough; else from the quickest of those it drew (a screen can't
   * be slower than its quickest frames). 0: no telling.
   */
  pace(): number {
    let ms = 0;
    if (this.held.n >= 8) ms = this.held.at(0.5);
    else if (this.frames >= 30) {
      const quick = (this.ride.n > this.rest.n ? this.ride : this.rest).at(0.1);
      const other = (this.ride.n > this.rest.n ? this.rest : this.ride).at(0.1);
      ms = other > 0 ? Math.min(quick, other) : quick;
    }
    if (!(ms > 0) || ms > 48) return 0;
    return nearest(1000 / ms, PACES);
  }

  /**
   * What's been counted, summed up; null with too little to say anything. `q`: the quality step now;
   * `canvas`: its size; `print`: whether the layer draws the board's face itself ("on"), the page does
   * ("off"), or the layer was to and couldn't ("failed" and the step: world3d/print.ts).
   */
  summary(o: { q: number; canvas: string; print?: string }): FrameSummary | null {
    if (this.frames < 120) return null;
    const pace = this.pace();
    const late = 1.5 * (1000 / (pace || 60));
    const of = (r: Run) =>
      r.n < 20 ? "-" : `${nearest(r.at(0.5), GAPS)}/${nearest(r.at(0.95), GAPS)} ms, late ${nearest(r.over(late) * 100, SHARE)}%`;
    const raw = (name: string, r: Run) =>
      `${name} n=${r.n} p50 ${r.at(0.5).toFixed(1)} p95 ${r.at(0.95).toFixed(1)} max ${Math.round(r.max)} late ${(r.over(late) * 100).toFixed(1)}% bins ${r.bins.join(",")}`;
    return {
      msg: `3D ${pace ? `${pace}Hz` : "pace unknown"} q${o.q}${o.print ? ` ${o.print === "on" ? "printed" : o.print === "off" ? "page board" : "print failed"}` : ""}: ride ${of(this.ride)}; else ${of(this.rest)}; script ${nearest(this.script.at(0.5), SCRIPT)} ms`,
      detail: [
        raw("ride", this.ride),
        raw("else", this.rest),
        `held n=${this.held.n} p50 ${this.held.at(0.5).toFixed(1)} p95 ${this.held.at(0.95).toFixed(1)}`,
        `script p50 ${this.script.at(0.5).toFixed(1)} p95 ${this.script.at(0.95).toFixed(1)} max ${Math.round(this.script.max)}; canvas ${o.canvas}; quality ${o.q}${o.print ? `; print ${o.print.slice(0, 120)}` : ""}`,
      ].join("\n"),
      worst: Math.round(this.ride.max),
    };
  }
}

/** When a visit tells the server: once it has seen a couple of moves, and again, leaving, if it played on (three times at most). */
export const TELL = { rides: 240, frames: 900, more: 1800, most: 3 };
