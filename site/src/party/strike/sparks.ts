/**
 * 趁热打铁: sparks and iron flowers. Thrown metal flies, cools, and bursts into forks, the way molten iron does when it is
 * beaten into the night. For the eyes only: nothing on the table feels them.
 */
import { CUT, G, L, W } from "./sim";

/** `side`: whose metal it is, gold or jade (2: ice and snow); `T`: how hot; `burns`: where one has touched the stone, [x, z, how wide, how hot, whose]. */
export type Sparks = ReturnType<typeof sparks>;

const onLane = (x: number, z: number) => Math.abs(z) < L && Math.abs(x) < W && Math.abs(x) * CUT + Math.abs(z) * (W - G) < W * CUT + (L - CUT) * (W - G);

export function sparks(max: number) {
  const a = () => new Float32Array(max);
  const s = { n: 0, x: a(), y: a(), z: a(), vx: a(), vy: a(), vz: a(), T: a(), size: a(), side: a(), burns: [] as number[][] };
  const life = a();
  const full = a();
  const fork = a();
  const hot = a();
  const r = Math.random;
  const cols = [s.x, s.y, s.z, s.vx, s.vy, s.vz, s.T, s.size, s.side, life, full, fork, hot];
  function add(x: number, y: number, z: number, vx: number, vy: number, vz: number, sec: number, side: number, size = 0.03, f = 0, T = 1.1) {
    if (s.n >= max) return;
    const i = s.n++;
    s.x[i] = x;
    s.y[i] = y;
    s.z[i] = z;
    s.vx[i] = vx;
    s.vy[i] = vy;
    s.vz[i] = vz;
    life[i] = full[i] = sec;
    s.side[i] = side;
    s.size[i] = size;
    fork[i] = f;
    hot[i] = T;
    s.T[i] = T;
  }
  /** `tired`: so many seconds of their lives are taken from them besides. */
  const step = (dt: number, tired = 0) => {
    for (let i = 0; i < s.n; i++) {
      life[i] -= dt + tired;
      if (fork[i] < 0 && life[i] > 0) {
        s.x[i] += (s.vx[i] + Math.sin(life[i] * 2 + i) * 0.5) * dt;
        s.z[i] += s.vz[i] * dt;
        s.y[i] += s.vy[i] * dt;
        if (s.y[i] < 0.02) life[i] = 0;
        else continue;
      } // a snowflake only sinks
      if (fork[i] > 0) {
        // a drop bursts: a pine-needle star of finer sparks
        fork[i] -= dt;
        if (fork[i] <= 0) {
          const n = 5 + ((r() * 5) | 0);
          for (let k = 0; k < n; k++) {
            const u = r() * 2 - 1;
            const f = r() * 6.283;
            const q = Math.sqrt(1 - u * u);
            const v = 1.4 + r() * r() * 6.4;
            add(
              s.x[i],
              s.y[i],
              s.z[i],
              s.vx[i] * 0.3 + q * Math.cos(f) * v,
              s.vy[i] * 0.3 + u * v,
              s.vz[i] * 0.3 + q * Math.sin(f) * v,
              0.26 + r() * 0.55,
              s.side[i],
              0.009 + r() * r() * 0.016,
              r() < 0.12 ? 0.16 + r() * 0.12 : 0,
              Math.min(0.94, hot[i] * 1.12),
            );
          }
          life[i] = Math.min(life[i], 0.18 + r() * 0.3);
        }
      }
      if (life[i] <= 0) {
        const j = --s.n;
        if (i !== j) for (const c of cols) c[i] = c[j];
        i--;
        continue;
      }
      const k = 1 - 0.42 * dt;
      s.vx[i] *= k;
      s.vz[i] *= k;
      s.vy[i] = s.vy[i] * k - 11.5 * dt;
      s.x[i] += s.vx[i] * dt;
      s.y[i] += s.vy[i] * dt;
      s.z[i] += s.vz[i] * dt;
      s.T[i] = hot[i] * Math.pow(life[i] / full[i], 0.55);
      if (s.vy[i] < 0 && s.y[i] < 0.03) {
        if (onLane(s.x[i], s.z[i])) {
          s.y[i] = 0.03;
          s.vy[i] *= -0.38;
          s.vx[i] *= 0.62;
          s.vz[i] *= 0.62;
          life[i] *= 0.72;
          if (s.burns.length < 160 && s.size[i] > 0.02 && s.T[i] > 0.3) s.burns.push([s.x[i], s.z[i], 0.09 + s.size[i] * 1.6, s.T[i] * 0.62, s.side[i]]);
        } else if (s.y[i] < -1.3) {
          s.vy[i] *= -0.3;
          s.y[i] = -1.3;
          life[i] *= 0.4;
        }
      }
    }
  };
  /** A knock: a few sparks thrown off the way the blow came. */
  const knock = (x: number, y: number, z: number, nx: number, nz: number, n: number, v: number, side: number, T = 1.05) => {
    for (let k = 0; k < n; k++) {
      const f = Math.atan2(nz, nx) + (r() - 0.5) * 2.5;
      const q = v * (0.3 + r() * 0.8);
      add(x, y, z, Math.cos(f) * q, r() * v * 0.75, Math.sin(f) * q, 0.14 + r() * 0.36, side, 0.018 + r() * 0.016, 0, T);
    }
  };
  const muzzle = (x: number, z: number, dx: number, dz: number, hotness: number, side: number) => {
    for (let k = 0; k < 5; k++) {
      const v = 5 + r() * 9;
      add(x, 0.45, z, dx * v + (r() - 0.5) * 3.4, r() * 2.4, dz * v + (r() - 0.5) * 3.4, 0.08 + r() * 0.2, side, 0.02, 0, 0.45 + 0.7 * hotness);
    }
  };
  /** A ladle of molten metal struck into the sky from one of the forges. */
  const flower = (x: number, z: number, side: number, n: number, power = 1, lean = 0, heat = 0.92) => {
    for (let k = 0; k < n; k++) {
      const f = (r() - 0.5) * 2.2;
      const big = r() * r() * r();
      const up = (8.5 + r() * 12.5) * power * (0.5 + 0.5 * Math.cos(f));
      const out = Math.sin(f) * (5 + r() * 9.5) * power;
      add(
        x + (r() - 0.5) * 1.6,
        0.1 + r() * 0.3,
        z + (r() - 0.5) * 0.7,
        out,
        up,
        lean * (0.4 + r()) * power + (r() - 0.5) * 5,
        1.3 + r() * 2,
        side,
        0.012 + big * 0.055,
        r() < 0.55 ? 0.42 + r() * 1.05 : 0,
        heat * (0.74 + r() * 0.26),
      );
    }
  };
  /** What a fire sends up by itself. */
  const drift = (z: number, side: number, n = 1) => {
    for (let k = 0; k < n; k++)
      add(
        (r() - 0.5) * 2 * G,
        -0.1,
        z + (r() - 0.5) * 1.2,
        (r() - 0.5) * 0.9,
        1.8 + r() * 3.4,
        (r() - 0.5) * 0.9,
        0.6 + r() * 1.3,
        side,
        0.013 + r() * 0.012,
        0,
        0.8,
      );
  };
  const snow = (n: number) => {
    for (let k = 0; k < n; k++)
      add((r() - 0.5) * 15, 7 + r() * 3, (r() - 0.5) * 24, 0.5 + r() * 0.6, -1.1 - r() * 1.0, (r() - 0.5) * 0.5, 9, 2, 0.028 + r() * 0.034, -1, 0.7);
  };
  /** A spent bead crumbles; a lantern takes; ice breaks. */
  const ash = (x: number, z: number, side: number, T: number) => {
    for (let k = 0; k < 4; k++)
      add(x, 0.12, z, (r() - 0.5) * 1.6, 0.6 + r() * 1.6, (r() - 0.5) * 1.6, 0.25 + r() * 0.3, side, 0.012 + r() * 0.01, 0, 0.25 + 0.5 * T);
  };
  const ice = (x: number, z: number, n = 26) => {
    for (let k = 0; k < n; k++) {
      const f = r() * 6.283;
      const v = 2 + r() * 6;
      add(x, 0.35, z, Math.cos(f) * v, 1 + r() * 5, Math.sin(f) * v, 0.35 + r() * 0.5, 2, 0.02 + r() * 0.03, 0, 0.9);
    }
  };
  const clear = () => {
    s.n = 0;
    s.burns.length = 0;
  };
  return Object.assign(s, { step, knock, muzzle, flower, drift, snow, ash, ice, clear });
}
