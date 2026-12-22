/** Things that move toward where they're wanted, keep their speed when that changes, and settle. */

/** One number on a spring. `freq`: how quick (turns a second); `damp`: 1 settles, under 1 swings past. */
export class Spring {
  v = 0;
  constructor(
    public x: number,
    public to = x,
    public freq = 3,
    public damp = 1,
  ) {}
  step(dt: number) {
    // semi-implicit, in small steps: steady however far apart the frames fall
    const w = this.freq * Math.PI * 2;
    let left = Math.min(dt, 0.1);
    while (left > 0) {
      const h = Math.min(left, 1 / 120);
      left -= h;
      this.v += (-(this.x - this.to) * w * w - this.v * 2 * this.damp * w) * h;
      this.x += this.v * h;
    }
    return this.x;
  }
  /** straight there */
  set(x: number) {
    this.x = this.to = x;
    this.v = 0;
  }
}

/** Three springs for a place in the room. */
export class Spring3 {
  x: Spring;
  y: Spring;
  z: Spring;
  constructor(x = 0, y = 0, z = 0, freq = 3, damp = 1) {
    this.x = new Spring(x, x, freq, damp);
    this.y = new Spring(y, y, freq, damp);
    this.z = new Spring(z, z, freq, damp);
  }
  to(x: number, y: number, z: number) {
    this.x.to = x;
    this.y.to = y;
    this.z.to = z;
  }
  set(x: number, y: number, z: number) {
    this.x.set(x);
    this.y.set(y);
    this.z.set(z);
  }
  tune(freq: number, damp = 1) {
    for (const s of [this.x, this.y, this.z]) {
      s.freq = freq;
      s.damp = damp;
    }
  }
  step(dt: number) {
    this.x.step(dt);
    this.y.step(dt);
    this.z.step(dt);
  }
}

export const clamp = (x: number, lo = 0, hi = 1) => Math.max(lo, Math.min(hi, x));
export const mix = (a: number, b: number, t: number) => a + (b - a) * t;
export const ease = (t: number) => t * t * (3 - 2 * t);
export const outBack = (t: number, k = 1.70158) => 1 + (k + 1) * (t - 1) ** 3 + k * (t - 1) ** 2;
export const outCubic = (t: number) => 1 - (1 - t) ** 3;
export const inCubic = (t: number) => t ** 3;
/** a steady random number for a seed */
export const hash = (n: number) => {
  const s = Math.sin(n * 127.1 + 311.7) * 43758.5453;
  return s - Math.floor(s);
};
