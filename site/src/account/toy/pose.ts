/**
 * What every joint of the toy is asked to do, as a row of numbers, and the springs that chase it: any
 * move can turn into any other at any moment, and everything arrives with a little too much enthusiasm.
 * (Nothing of three.js in here: the maker page knows the moves before the 3D is down.)
 */

/**
 * A pose, in degrees and the toy's own units. An arm is where its upper and lower halves point:
 * `up` 0 hangs down, 90 straight out, 150 overhead; `fwd` 0 to the side, 90 to the front.
 */
export const P = {
  // the whole toy: these follow the move exactly (a jump has to be a jump)
  x: 0, y: 1, z: 2, yaw: 3, pitch: 4, roll: 5, /** taller (+) or squashed (-) */ sq: 6,
  // from here on, sprung
  hipP: 7, hipY: 8, hipR: 9, chP: 10, chY: 11, chR: 12, hdP: 13, hdY: 14, hdR: 15,
  Lu: 16, Lf: 17, Lu2: 18, Lf2: 19, Ru: 20, Rf: 21, Ru2: 22, Rf2: 23,
  legLs: 24, legLo: 25, legRs: 26, legRo: 27, ftL: 28, ftR: 29,
} as const;
export const DIRECT = 7;
export const SIZE = 30;
export type Pose = Float32Array;

/** arms hanging a little off the body, the way it's cast */
export const REST: Pose = (() => {
  const r = new Float32Array(SIZE);
  r[P.Lu] = r[P.Ru] = 40;
  r[P.Lf] = r[P.Rf] = 6;
  r[P.Lu2] = r[P.Ru2] = 30;
  r[P.Lf2] = r[P.Rf2] = 24;
  return r;
})();

/** A row of numbers chasing another: `hz` how quickly, `z` how much it overshoots (1 not at all). */
export class Springs {
  readonly at: Pose = REST.slice();
  private readonly v = new Float32Array(SIZE);
  /** jump straight there */
  set(to: Pose) {
    this.at.set(to);
    this.v.fill(0);
  }
  kick(i: number, v: number) {
    this.v[i] += v;
  }
  step(to: Pose, dt: number, hz: number, z: number) {
    const w = hz * Math.PI * 2;
    const n = Math.max(1, Math.ceil(dt / 0.008));
    const h = dt / n;
    for (let k = 0; k < n; k++)
      for (let i = DIRECT; i < SIZE; i++) {
        // the head and the hips are heavier than the hands
        const f = i <= P.hdR ? w * 0.82 : w;
        this.v[i] += (f * f * (to[i] - this.at[i]) - 2 * z * f * this.v[i]) * h;
        this.at[i] += this.v[i] * h;
      }
    for (let i = 0; i < DIRECT; i++) this.at[i] = to[i];
  }
  /** how fast something turns, for what dangles from it */
  speed(i: number) {
    return this.v[i];
  }
}
