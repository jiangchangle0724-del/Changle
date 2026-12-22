import { EYE } from "./shape";

/** Turning a star: quaternions as four numbers (x, y, z, w) in a longer array. */

/**
 * A star in the heap as it is shown: tipped a little towards the eye, so more of them look like stars
 * and fewer like beans seen from the side. The tilt is nothing for one that faces us already and for
 * one seen exactly edge on (it would have to choose a side), so it never jumps as they tumble.
 */
export function shown(q: Float32Array, m: number, x: number, y: number, z: number, out: Float32Array, o: number, much = 0.6) {
  const [a, b, c, w] = [q[m], q[m + 1], q[m + 2], q[m + 3]];
  // the way it is thin, and the way to the eye
  const tx = 2 * (a * c + w * b);
  const ty = 2 * (b * c - w * a);
  const tz = 1 - 2 * (a * a + b * b);
  let ex = EYE[0] - x;
  let ey = EYE[1] - y;
  let ez = EYE[2] - z;
  const l = Math.hypot(ex, ey, ez);
  ex /= l;
  ey /= l;
  ez /= l;
  const cos = tx * ex + ty * ey + tz * ez;
  // about the line across both, by much * sin 2θ / 2 (θ between them), half of it for the quaternion
  const f = cos * much * 0.5;
  const rx = (ty * ez - tz * ey) * f;
  const ry = (tz * ex - tx * ez) * f;
  const rz = (tx * ey - ty * ex) * f;
  const qx = a + rx * w + ry * c - rz * b;
  const qy = b + ry * w + rz * a - rx * c;
  const qz = c + rz * w + rx * b - ry * a;
  const qw = w - rx * a - ry * b - rz * c;
  const n = Math.hypot(qx, qy, qz, qw) || 1;
  out[o] = qx / n;
  out[o + 1] = qy / n;
  out[o + 2] = qz / n;
  out[o + 3] = qw / n;
}

export type Turn = [number, number, number, number];

/** first `b`, then `a` */
export function then(a: Turn, b: Turn): Turn {
  return [
    a[3] * b[0] + a[0] * b[3] + a[1] * b[2] - a[2] * b[1],
    a[3] * b[1] - a[0] * b[2] + a[1] * b[3] + a[2] * b[0],
    a[3] * b[2] + a[0] * b[1] - a[1] * b[0] + a[2] * b[3],
    a[3] * b[3] - a[0] * b[0] - a[1] * b[1] - a[2] * b[2],
  ];
}

/** about one of the world's own axes (0 x, 1 y, 2 z), by an angle */
export function about(axis: 0 | 1 | 2, angle: number): Turn {
  const t: Turn = [0, 0, 0, Math.cos(angle / 2)];
  t[axis] = Math.sin(angle / 2);
  return t;
}

/** some of the way from one to the other, the short way round */
export function between(a: Turn, b: Turn, k: number): Turn {
  const s = a[0] * b[0] + a[1] * b[1] + a[2] * b[2] + a[3] * b[3] < 0 ? -1 : 1;
  const t = a.map((v, i) => v * (1 - k) + b[i] * s * k) as Turn;
  const l = Math.hypot(...t) || 1;
  return t.map((v) => v / l) as Turn;
}

/** a star at this place looking straight at us, one tip up, leaning by `lean` */
export function facing(y: number, z: number, lean = 0): Turn {
  const pitch = Math.atan2(EYE[2] - z, y - EYE[1]);
  return then(about(0, Math.PI / 2 - pitch), about(2, Math.PI / 2 + lean));
}
