import { FLOOR, MOUTH, WALL, widthAt, type V3 } from "./shape";

/**
 * The stars in the jar, as lozenges: flat one way, round the other two, a little smaller than the stars
 * so their tips lock together. Positions first (each step moves them, then pushes apart whatever
 * overlaps, turning what's flat to lie flat, and reads the speed off what's left), which settles a heap
 * without the shivering that forces give. No drawing here and no clock: jar/gl.ts draws it, Jar.tsx
 * runs it, tests/wish-jar.test.ts drops a few thousand stars through it.
 */
export const MOST = 96;

export type Hit = { i: number; speed: number; glass: boolean };

const STEPS = 4;
const G = 15;
/** a star's lozenge against the star's own size: how far it reaches across, and through */
const ACROSS = 0.7;
const THROUGH = 0.42;
const A = ACROSS ** 2;
const B = ACROSS ** 2 - THROUGH ** 2;
/** how hard a star is to turn, against how hard it is to move */
const TURNS = 0.2;
/** how much of a push that lays it flat stays with it as spin */
const TOPPLE = 0.7;
/** slower than this, on top of something, is lying still */
const STILL = 0.16;

export class Pile {
  n = 0;
  /** what each star stands for: Jar.tsx's own numbers */
  readonly who = new Int32Array(MOST);
  readonly x = new Float32Array(MOST * 3);
  readonly v = new Float32Array(MOST * 3);
  readonly q = new Float32Array(MOST * 4);
  readonly spin = new Float32Array(MOST * 3);
  readonly size = new Float32Array(MOST);
  /** held (by a finger, or on its way out of the jar): moved by hand, and nothing pushes it */
  readonly held = new Uint8Array(MOST);
  /** still above the mouth, on its way in: once inside, no shaking throws a star out again */
  private readonly entering = new Uint8Array(MOST);
  /** how buried each one is, 0 to 1: what's round it keeps the light off */
  readonly shade = new Float32Array(MOST);
  /** the way each one is thin */
  private readonly thin = new Float32Array(MOST * 3);
  private readonly was = new Float32Array(MOST * 3);
  private readonly last = new Float32Array(MOST * 3);
  private readonly touch = new Uint8Array(MOST);
  /** something under it holds it up */
  private readonly rests = new Uint8Array(MOST);
  /** which way is down (a tilted phone moves it) */
  readonly down: V3 = [0, 0, -1];
  /** a finger in the jar: where it is, how wide, and whether it is there */
  readonly finger = { x: 0, y: 0, z: 0, r: 0.2, on: false };
  private frames = 0;
  private h = 1 / 240;
  /** seconds since anything stirred them: the longer, the sooner what still creeps stops */
  private calm = 0;
  /** looks in a row at which nothing had gone anywhere */
  private quiet = 0;
  asleep = false;
  onHit: ((h: Hit) => void) | null = null;

  add(who: number, size: number, at: V3, turn: [number, number, number, number], v: V3 = [0, 0, 0]) {
    if (this.n >= MOST) return -1;
    const i = this.n++;
    this.who[i] = who;
    this.size[i] = size;
    this.held[i] = 0;
    this.entering[i] = at[2] > MOUTH.z - size ? 1 : 0;
    this.shade[i] = 0;
    this.x.set(at, i * 3);
    this.v.set(v, i * 3);
    this.q.set(turn, i * 4);
    this.spin.set([0, 0, 0], i * 3);
    this.wake();
    return i;
  }

  remove(i: number) {
    const last = --this.n;
    if (i !== last) {
      this.who[i] = this.who[last];
      this.size[i] = this.size[last];
      this.held[i] = this.held[last];
      this.entering[i] = this.entering[last];
      this.shade[i] = this.shade[last];
      for (const [a, w] of [[this.x, 3], [this.v, 3], [this.spin, 3], [this.q, 4]] as const) a.copyWithin(i * w, last * w, last * w + w);
    }
    this.wake();
  }

  at(who: number) {
    for (let i = 0; i < this.n; i++) if (this.who[i] === who) return i;
    return -1;
  }

  wake() {
    this.calm = 0;
    this.quiet = 0;
    this.asleep = false;
  }

  /** a knock on the jar: every star jumps, the top ones most */
  knock(power: number, side = 0, rnd: () => number = Math.random) {
    for (let i = 0; i < this.n; i++) {
      if (this.held[i] || this.entering[i]) continue;
      const k = i * 3;
      const lift = 0.45 + 0.75 * Math.min(1, Math.max(0, this.x[k + 2] - FLOOR));
      this.v[k] += power * (side * 0.7 + (rnd() - 0.5) * 1.1);
      this.v[k + 1] += power * (rnd() - 0.5) * 1.1;
      this.v[k + 2] += power * lift * (0.7 + 0.6 * rnd());
      this.spin[k] += power * (rnd() - 0.5) * 9;
      this.spin[k + 1] += power * (rnd() - 0.5) * 9;
      this.spin[k + 2] += power * (rnd() - 0.5) * 9;
    }
    this.wake();
  }

  /** a finger drawn across the glass stirs them round the jar's middle, the near side the way it goes */
  stir(speed: number) {
    for (let i = 0; i < this.n; i++) {
      if (this.held[i]) continue;
      const k = i * 3;
      // (seen from above, the near side is y < 0: going right there is turning anticlockwise)
      this.v[k] += -this.x[k + 1] * speed;
      this.v[k + 1] += this.x[k] * speed;
      this.v[k + 2] += Math.abs(speed) * 0.05;
    }
    this.wake();
  }

  /** let star `i` go where it is: above the mouth it falls in, inside it stays in */
  free(i: number) {
    this.held[i] = 0;
    this.entering[i] = this.x[i * 3 + 2] > MOUTH.z - this.size[i] ? 1 : 0;
    this.wake();
  }

  /** `dt` seconds on (stage.ts gives it sixtieths). True while anything moves. */
  step(dt = 1 / 60): boolean {
    if (this.asleep) return false;
    // (speeds are read off the distance gone: no time at all would make them endless)
    if (!(dt > 0.001)) return true;
    const h = Math.min(dt, 1 / 30) / STEPS;
    this.calm += h * STEPS;
    for (let s = 0; s < STEPS; s++) this.sub(h);
    // at rest when nobody has gone anywhere for a while (a heap always trembles a little: speed says nothing)
    if (++this.frames % 4 === 0) this.bury(0.4);
    if (this.frames % 10 === 0) {
      let far = 0;
      for (let k = 0; k < this.n * 3; k++) far = Math.max(far, Math.abs(this.x[k] - this.last[k]));
      this.last.set(this.x);
      if (!(far < 50)) this.rescue();
      this.quiet = far < 0.006 && !this.finger.on ? this.quiet + 1 : 0;
      if (this.quiet > 1) {
        this.v.fill(0, 0, this.n * 3);
        this.spin.fill(0, 0, this.n * 3);
        this.asleep = true;
        this.bury();
      }
    }
    return true;
  }

  /** (should a star ever get nowhere that can be worked out: in at the top again) */
  private rescue() {
    for (let i = 0; i < this.n; i++) {
      if ([...this.x.subarray(i * 3, i * 3 + 3), ...this.q.subarray(i * 4, i * 4 + 4)].every((c) => Math.abs(c) < 50)) continue;
      // (each a little to its own side, and turned its own way: one exactly on another would balance there)
      this.x.set([0.1 * Math.cos(i * 2.4), 0.1 * Math.sin(i * 2.4), MOUTH.z + 0.3 + i * 0.25], i * 3);
      this.v.set([0, 0, -1], i * 3);
      this.spin.set([0, 0, 0], i * 3);
      this.q.set([Math.sin(i), 0, 0, Math.cos(i)], i * 4);
      this.entering[i] = 1;
    }
  }

  private sub(h: number) {
    this.h = h;
    const { n, x, v, was, size, held, spin, touch, rests, thin, down, finger } = this;
    for (let i = 0; i < n; i++) {
      const k = i * 3;
      was[k] = x[k];
      was[k + 1] = x[k + 1];
      was[k + 2] = x[k + 2];
      touch[i] = 0;
      rests[i] = 0;
      this.flat(i);
      if (held[i]) continue;
      v[k] += down[0] * G * h;
      v[k + 1] += down[1] * G * h;
      v[k + 2] += down[2] * G * h;
      x[k] += v[k] * h;
      x[k + 1] += v[k + 1] * h;
      x[k + 2] += v[k + 2] * h;
    }
    // apart from each other
    for (let i = 0; i < n; i++) {
      if (held[i]) continue;
      const a = i * 3;
      for (let j = i + 1; j < n; j++) {
        if (held[j]) continue;
        const b = j * 3;
        const dx = x[b] - x[a];
        const most = (size[i] + size[j]) * ACROSS;
        if (dx > most || dx < -most) continue;
        const dy = x[b + 1] - x[a + 1];
        const dz = x[b + 2] - x[a + 2];
        const d2 = dx * dx + dy * dy + dz * dz;
        if (d2 >= most * most || d2 < 1e-9) continue;
        const d = Math.sqrt(d2);
        const nx = dx / d;
        const ny = dy / d;
        const nz = dz / d;
        // how far each reaches towards the other, the way it lies
        const ci = thin[a] * nx + thin[a + 1] * ny + thin[a + 2] * nz;
        const cj = thin[b] * nx + thin[b + 1] * ny + thin[b + 2] * nz;
        const ri = size[i] * Math.sqrt(A - B * ci * ci);
        const rj = size[j] * Math.sqrt(A - B * cj * cj);
        const r = ri + rj;
        if (d >= r) continue;
        // (a big star moves a small one, not the other way round; and each gives way by turning as well)
        const wi = 1 / size[i] ** 3;
        const wj = 1 / size[j] ** 3;
        const gi = (B * ci * size[i] * size[i]) / ri;
        const gj = (B * cj * size[j] * size[j]) / rj;
        const ti = (gi * gi * (1 - ci * ci) * wi) / (TURNS * size[i] * size[i]);
        const tj = (gj * gj * (1 - cj * cj) * wj) / (TURNS * size[j] * size[j]);
        const push = (r - d) / (wi + wj + ti + tj);
        x[a] -= nx * push * wi;
        x[a + 1] -= ny * push * wi;
        x[a + 2] -= nz * push * wi;
        x[b] += nx * push * wj;
        x[b + 1] += ny * push * wj;
        x[b + 2] += nz * push * wj;
        this.lay(i, nx, ny, nz, (push * gi * wi) / (TURNS * size[i] * size[i]));
        this.lay(j, nx, ny, nz, (push * gj * wj) / (TURNS * size[j] * size[j]));
        this.rub(i, j, nx, ny, nz, r - d);
        if (touch[i] < 9) touch[i]++;
        if (touch[j] < 9) touch[j]++;
        const over = nx * down[0] + ny * down[1] + nz * down[2];
        if (over > 0.3) rests[i] = 1;
        else if (over < -0.3) rests[j] = 1;
        const speed = ((v[a] - v[b]) * dx + (v[a + 1] - v[b + 1]) * dy + (v[a + 2] - v[b + 2]) * dz) / d;
        if (speed > 0.5) this.onHit?.({ i: size[i] < size[j] ? i : j, speed, glass: false });
      }
    }
    for (let i = 0; i < n; i++) {
      if (held[i]) continue;
      const k = i * 3;
      if (finger.on) {
        const dx = x[k] - finger.x;
        const dy = x[k + 1] - finger.y;
        const dz = x[k + 2] - finger.z;
        const r = finger.r + size[i] * 0.6;
        const d = Math.hypot(dx, dy, dz) || 1e-4;
        if (d < r) {
          // (softly: a finger through glass is a nudge, not a wall)
          const p = ((r - d) / d) * 0.16;
          x[k] += dx * p;
          x[k + 1] += dy * p;
          x[k + 2] += dz * p;
        }
      }
      const bounce = this.wall(i, h);
      // held up and all but still: it stays put (a heap trembles as it's worked out, and stars would creep on it for ever)
      if (rests[i] && !finger.on && (x[k] - was[k]) ** 2 + (x[k + 1] - was[k + 1]) ** 2 + (x[k + 2] - was[k + 2]) ** 2 < (STILL * h) ** 2) {
        x[k] = was[k];
        x[k + 1] = was[k + 1];
        x[k + 2] = was[k + 2];
        v[k] = v[k + 1] = v[k + 2] = 0;
        spin[k] *= 0.8;
        spin[k + 1] *= 0.8;
        spin[k + 2] *= 0.8;
        this.turn(i, h);
        continue;
      }
      v[k] = (x[k] - was[k]) / h + bounce[0];
      v[k + 1] = (x[k + 1] - was[k + 1]) / h + bounce[1];
      v[k + 2] = (x[k + 2] - was[k + 2]) / h + bounce[2];
      // what a heap takes out of a star's speed, and of its spin
      const cap = Math.hypot(v[k], v[k + 1], v[k + 2]);
      const drag = touch[i] ? 1 - Math.min(0.5, (1.5 + touch[i] * 0.6 + this.calm) * h) : 1 - 0.12 * h;
      v[k] *= drag;
      v[k + 1] *= drag;
      v[k + 2] *= drag;
      if (cap > 7) {
        v[k] *= 7 / cap;
        v[k + 1] *= 7 / cap;
        v[k + 2] *= 7 / cap;
      }
      const slow = touch[i] ? Math.exp(-(5 + touch[i] * 2) * h) : Math.exp(-0.4 * h);
      spin[k] *= slow;
      spin[k + 1] *= slow;
      spin[k + 2] *= slow;
      this.turn(i, h);
    }
  }

  /** which way star `i` is thin, from how it is turned */
  private flat(i: number) {
    const { q, thin } = this;
    const m = i * 4;
    const [a, b, c, w] = [q[m], q[m + 1], q[m + 2], q[m + 3]];
    thin[i * 3] = 2 * (a * c + w * b);
    thin[i * 3 + 1] = 2 * (b * c - w * a);
    thin[i * 3 + 2] = 1 - 2 * (a * a + b * b);
  }

  /** pressed along n, a star turns its flat side to it: by `by` about the line across both */
  private lay(i: number, nx: number, ny: number, nz: number, by: number) {
    if (by > -1e-7 && by < 1e-7) return;
    const { q, thin, spin } = this;
    const k = i * 3;
    const m = i * 4;
    // (half the turn, and never far at once)
    const f = Math.max(-0.12, Math.min(0.12, by)) * 0.5;
    const wx = (thin[k + 1] * nz - thin[k + 2] * ny) * f;
    const wy = (thin[k + 2] * nx - thin[k] * nz) * f;
    const wz = (thin[k] * ny - thin[k + 1] * nx) * f;
    // (it goes on turning that way: something that topples picks up speed)
    const keep = (2 * TOPPLE) / this.h;
    spin[k] += wx * keep;
    spin[k + 1] += wy * keep;
    spin[k + 2] += wz * keep;
    const [a, b, c, w] = [q[m], q[m + 1], q[m + 2], q[m + 3]];
    q[m] = a + wx * w + wy * c - wz * b;
    q[m + 1] = b + wy * w + wz * a - wx * c;
    q[m + 2] = c + wz * w + wx * b - wy * a;
    q[m + 3] = w - wx * a - wy * b - wz * c;
    const l = Math.hypot(q[m], q[m + 1], q[m + 2], q[m + 3]) || 1;
    q[m] /= l;
    q[m + 1] /= l;
    q[m + 2] /= l;
    q[m + 3] /= l;
    this.flat(i);
  }

  /** two stars pressed together hold on to each other as hard as they're pressed; what still slides turns them */
  private rub(i: number, j: number, nx: number, ny: number, nz: number, press: number) {
    const { x, was, spin, size } = this;
    const a = i * 3;
    const b = j * 3;
    let tx = x[a] - was[a] - (x[b] - was[b]);
    let ty = x[a + 1] - was[a + 1] - (x[b + 1] - was[b + 1]);
    let tz = x[a + 2] - was[a + 2] - (x[b + 2] - was[b + 2]);
    const along = tx * nx + ty * ny + tz * nz;
    tx -= along * nx;
    ty -= along * ny;
    tz -= along * nz;
    const f = grip(Math.hypot(tx, ty, tz), press) * 0.5;
    x[a] -= tx * f;
    x[a + 1] -= ty * f;
    x[a + 2] -= tz * f;
    x[b] += tx * f;
    x[b + 1] += ty * f;
    x[b + 2] += tz * f;
    const w = 14 / (size[i] + size[j]);
    const cx = (ny * tz - nz * ty) * w;
    const cy = (nz * tx - nx * tz) * w;
    const cz = (nx * ty - ny * tx) * w;
    spin[a] += cx;
    spin[a + 1] += cy;
    spin[a + 2] += cz;
    spin[b] += cx;
    spin[b + 1] += cy;
    spin[b + 2] += cz;
  }

  private readonly out: V3 = [0, 0, 0];
  /** inside the glass: a star that has gone into it comes back out, rolls along it, and bounces if it was quick */
  private wall(i: number, h: number): V3 {
    const { x, v, was, spin, size, touch, thin } = this;
    const out = this.out;
    out[0] = out[1] = out[2] = 0;
    const k = i * 3;
    const r = size[i] * ACROSS;
    const px = x[k];
    const py = x[k + 1];
    const pz = x[k + 2];
    const rho = Math.hypot(px, py);
    if (this.entering[i]) {
      // on its way in: the air over the jar steers it to the middle, the lip turns it in, and once it's through, it's in
      const room = MOUTH.r - r;
      const home = Math.exp(-6 * h);
      x[k] = was[k] + (x[k] - was[k]) * home - (rho > room * 0.6 ? px * 3 * h : 0);
      x[k + 1] = was[k + 1] + (x[k + 1] - was[k + 1]) * home - (rho > room * 0.6 ? py * 3 * h : 0);
      if (pz < MOUTH.z + r && rho > room) {
        x[k] = (px / rho) * room;
        x[k + 1] = (py / rho) * room;
      }
      if (pz > MOUTH.z - r) return out;
      this.entering[i] = 0;
    }
    // a lid nobody sees: however hard the jar is shaken, they stay in it
    if (pz > MOUTH.z - r) {
      x[k + 2] = MOUTH.z - r;
      const room = MOUTH.r - r;
      if (rho > room) {
        x[k] = (px / rho) * room;
        x[k + 1] = (py / rho) * room;
      }
      if (v[k + 2] > 0) out[2] = -0.3 * v[k + 2];
      return out;
    }
    // the nearest piece of the glass
    let best = 1e9;
    let br = 0;
    let bz = 0;
    for (let w = 0; w < WALL.length; w += 5) {
      const t = Math.max(0, Math.min(WALL[w + 4], (rho - WALL[w]) * WALL[w + 2] + (pz - WALL[w + 1]) * WALL[w + 3]));
      const cr = WALL[w] + WALL[w + 2] * t;
      const cz = WALL[w + 1] + WALL[w + 3] * t;
      const d = (rho - cr) ** 2 + (pz - cz) ** 2;
      if (d < best) {
        best = d;
        br = cr;
        bz = cz;
      }
    }
    const inside = pz > FLOOR && rho < widthAt(pz);
    let d = Math.sqrt(best);
    if (inside && d >= r) return out;
    // which way is in, from the glass (a star right on it, or through it, goes back the way it came)
    let nr = rho - br;
    let nz = pz - bz;
    if (d < 1e-5) {
      nr = pz <= FLOOR + 1e-3 ? 0 : -1;
      nz = pz <= FLOOR + 1e-3 ? 1 : 0;
      d = 0;
    } else {
      const s = inside ? 1 / d : -1 / d;
      nr *= s;
      nz *= s;
    }
    const ux = rho > 1e-6 ? px / rho : 1;
    const uy = rho > 1e-6 ? py / rho : 0;
    // the way out of the glass, in the round
    const nx = ux * nr;
    const ny = uy * nr;
    // how far it reaches that way, the way it lies: some of what's too much it gives way to by turning flat
    const c = thin[k] * nx + thin[k + 1] * ny + thin[k + 2] * nz;
    const reach = size[i] * Math.sqrt(A - B * c * c);
    if (inside && d >= reach) return out;
    const g = (B * c * size[i] * size[i]) / reach;
    const t = (g * g * (1 - c * c)) / (TURNS * size[i] * size[i]);
    const push = (reach - (inside ? d : -d)) / (1 + t);
    this.lay(i, nx, ny, nz, (push * g) / (TURNS * size[i] * size[i]));
    const at = inside ? d + push : Math.max(0, push - d);
    const goR = br + nr * at;
    x[k] = ux * Math.max(0, goR);
    x[k + 1] = uy * Math.max(0, goR);
    x[k + 2] = bz + nz * at;
    const into = -(v[k] * nx + v[k + 1] * ny + v[k + 2] * nz);
    if (touch[i] < 9) touch[i]++;
    if (nx * this.down[0] + ny * this.down[1] + nz * this.down[2] < -0.3) this.rests[i] = 1;
    // rubbing along the glass: slower, and turning the way it rolls
    let tx = x[k] - was[k];
    let ty = x[k + 1] - was[k + 1];
    let tz = x[k + 2] - was[k + 2];
    const along = tx * nx + ty * ny + tz * nz;
    tx -= along * nx;
    ty -= along * ny;
    tz -= along * nz;
    // (glass is slippery, its floor less so: a star doesn't hang on the side of the jar)
    const f = grip(Math.hypot(tx, ty, tz), Math.hypot(px - x[k], py - x[k + 1], pz - x[k + 2])) * (nz > 0.7 ? 1 : 0.35);
    x[k] -= tx * f;
    x[k + 1] -= ty * f;
    x[k + 2] -= tz * f;
    const roll = 1 / (h * reach);
    const blend = 0.25;
    spin[k] += ((ny * tz - nz * ty) * roll - spin[k]) * blend;
    spin[k + 1] += ((nz * tx - nx * tz) * roll - spin[k + 1]) * blend;
    spin[k + 2] += ((nx * ty - ny * tx) * roll - spin[k + 2]) * blend;
    if (into > 0.5) {
      this.onHit?.({ i, speed: into, glass: true });
      const e = 0.32 * into;
      out[0] = nx * e;
      out[1] = ny * e;
      out[2] = nz * e;
    }
    return out;
  }

  /** turn star `i` by its spin for `h` seconds */
  turn(i: number, h: number) {
    const { q, spin } = this;
    const k = i * 3;
    const m = i * 4;
    const wx = spin[k] * h * 0.5;
    const wy = spin[k + 1] * h * 0.5;
    const wz = spin[k + 2] * h * 0.5;
    const [x, y, z, w] = [q[m], q[m + 1], q[m + 2], q[m + 3]];
    q[m] = x + wx * w + wy * z - wz * y;
    q[m + 1] = y + wy * w + wz * x - wx * z;
    q[m + 2] = z + wz * w + wx * y - wy * x;
    q[m + 3] = w - wx * x - wy * y - wz * z;
    const l = Math.hypot(q[m], q[m + 1], q[m + 2], q[m + 3]) || 1;
    q[m] /= l;
    q[m + 1] /= l;
    q[m + 2] /= l;
    q[m + 3] /= l;
  }

  /** how deep in the heap each star lies: those above it and in front of it keep the light off it (`by`: how far from what it was to what it is, so it doesn't flicker) */
  bury(by = 1) {
    const { n, x, size, shade } = this;
    for (let i = 0; i < n; i++) {
      let s = 0;
      const a = i * 3;
      for (let j = 0; j < n; j++) {
        if (j === i || this.held[j]) continue;
        const b = j * 3;
        const dx = x[b] - x[a];
        const dy = x[b + 1] - x[a + 1];
        const dz = x[b + 2] - x[a + 2];
        const d = Math.hypot(dx, dy, dz);
        const near = (size[i] + size[j]) * 1.5;
        if (d > near || d < 1e-5) continue;
        // (the lamp is up, in front and a little to the left)
        const toLamp = (dx * -0.35 + dy * -0.5 + dz * 0.79) / d;
        if (toLamp > 0) s += toLamp * (1 - d / near) * 1.1;
      }
      shade[i] += (Math.min(1, s) - shade[i]) * by;
    }
  }

  /** where the `k`th of a whole jarful starts, one over the other, so they fall in without fighting over the mouth */
  static above(k: number, size: number, rnd: () => number): V3 {
    const a = rnd() * Math.PI * 2;
    const r = (MOUTH.r - size) * 0.6 * Math.sqrt(rnd());
    return [r * Math.cos(a), r * Math.sin(a), MOUTH.z + size + k * size * 1.7];
  }

  /** drop them in and let them lie, all at once, before anyone looks (`most`: 1 only lets what lies there close up) */
  settle(rnd: () => number, seconds = 6, most = 3) {
    const hit = this.onHit;
    this.onHit = null;
    this.frames = 0;
    // (a tap on the table twice, as you would, so none hang in the neck)
    for (let taps = 0; taps < most; taps++) {
      if (taps) this.knock(1.1, 0, rnd);
      for (let t = 0; t < seconds && !this.asleep; t += 1 / 60) this.step(1 / 60);
    }
    this.onHit = hit;
    this.bury();
  }
}

/** how much of a slide the grip between two things takes back: all of it while it's small against how hard they press (stars have points, they catch), or as much as sliding ones hold */
const grip = (slide: number, press: number) => (slide < press * 0.7 ? 1 : slide > 1e-9 ? Math.min(1, (press * 0.45) / slide) : 0);

/**
 * How big the stars are when there are `n` in the jar: as big as they go while the heap stays under the
 * jar's shoulder, and never so few that one rattles about like a boulder.
 */
export function sizeFor(n: number) {
  return Math.max(0.1, Math.min(0.24, 0.6 / Math.cbrt(Math.max(1, n))));
}

/** a turn picked evenly from all of them */
export function anyTurn(rnd: () => number): [number, number, number, number] {
  const a = rnd();
  const b = rnd() * Math.PI * 2;
  const c = rnd() * Math.PI * 2;
  return [Math.sqrt(1 - a) * Math.sin(b), Math.sqrt(1 - a) * Math.cos(b), Math.sqrt(a) * Math.sin(c), Math.sqrt(a) * Math.cos(c)];
}
