// Motion that a finger can start, catch and send back: springs and glides worked out from where a
// thing is and how fast it's going, never from a fixed path. (CSS moves answer events and can't be
// caught; these can, at any frame, and what follows starts from there.)

/** What runs: stop it, and ask it where it is and how fast it's going right now. */
export interface Run {
  stop(): void;
  /** Its value, and its speed per millisecond. */
  now(): { x: number; v: number };
}

type Path = (ms: number) => { x: number; v: number; rest: boolean };

function run(path: Path, step: (x: number) => void, end?: () => void): Run {
  const start = performance.now();
  let frame = 0;
  let last = path(0);
  const tick = () => {
    last = path(performance.now() - start);
    step(last.x);
    if (last.rest) end?.();
    else frame = requestAnimationFrame(tick);
  };
  frame = requestAnimationFrame(tick);
  return {
    stop: () => cancelAnimationFrame(frame),
    now: () => path(performance.now() - start),
  };
}

/**
 * A spring from `from` to `to`, starting at the speed the finger left it (`v`, per ms). `response` is
 * how quick it is, in ms (Apple's response), and `damping` 1 never overshoots; a little under 1 only
 * for what was thrown.
 */
export function springPath(o: { from: number; to: number; v?: number; response?: number; damping?: number; near?: number }): Path {
  const w = (2 * Math.PI) / (o.response ?? 350);
  const z = Math.min(1, o.damping ?? 1);
  const x0 = o.from - o.to;
  const v0 = o.v ?? 0;
  const near = o.near ?? 0.4;
  return (t) => {
    let x: number;
    let v: number;
    if (z >= 1) {
      const b = v0 + w * x0;
      const e = Math.exp(-w * t);
      x = (x0 + b * t) * e;
      v = (b - w * (x0 + b * t)) * e;
    } else {
      const d = w * Math.sqrt(1 - z * z);
      const b = (v0 + z * w * x0) / d;
      const e = Math.exp(-z * w * t);
      const c = Math.cos(d * t);
      const s = Math.sin(d * t);
      x = e * (x0 * c + b * s);
      v = e * ((b * d - z * w * x0) * c - (x0 * d + z * w * b) * s);
    }
    const rest = Math.abs(x) < near && Math.abs(v) < near / 40;
    return { x: rest ? o.to : o.to + x, v: rest ? 0 : v, rest };
  };
}

export const spring = (o: Parameters<typeof springPath>[0], step: (x: number) => void, end?: () => void): Run => run(springPath(o), step, end);

/** How far something thrown at `v` (per ms) goes before friction stops it (Apple's projection). */
export const reach = (v: number, glide = 420) => v * glide;

/**
 * Something thrown that slows down by itself and lands exactly on `to`: friction, not a spring, so it
 * leaves the finger at the finger's speed and never comes back. How long it takes follows from the
 * speed; when the landing spot doesn't suit the throw, a spring takes it there instead.
 */
export function glidePath(o: { from: number; to: number; v: number; near?: number }): Path {
  const far = o.to - o.from;
  const time = far / o.v;
  if (!Number.isFinite(time) || time < 160 || time > 1400) return springPath({ from: o.from, to: o.to, v: o.v, response: 520, near: o.near });
  const total = time * SLOWING;
  return (t) => {
    const left = Math.max(0, 1 - t / total);
    return { x: o.to - far * left ** SLOWING, v: (o.v * left ** (SLOWING - 1)), rest: left === 0 };
  };
}
/** How a throw dies down: quickly at first, then a slow last stretch worth watching. */
const SLOWING = 3.2;
export const glide = (o: Parameters<typeof glidePath>[0], step: (x: number) => void, end?: () => void): Run => run(glidePath(o), step, end);

/** Past an edge a thing follows the finger less and less, and never stops dead. */
export const rubber = (over: number, size: number) => (over * size * 0.55) / (size + 0.55 * Math.abs(over));

/** The last few places of a finger, for how fast it's going when it lets go. */
export class Trail {
  private spots: { x: number; y: number; t: number }[] = [];
  add(x: number, y: number, t: number) {
    this.spots.push({ x, y, t });
    while (this.spots.length > 2 && t - this.spots[0].t > 90) this.spots.shift();
  }
  /** Speed in px per ms over the last moments; still for a while, it's 0. */
  speed(t: number): { x: number; y: number } {
    const a = this.spots[0];
    const b = this.spots[this.spots.length - 1];
    if (!a || !b || b.t === a.t || t - b.t > 80) return { x: 0, y: 0 };
    return { x: (b.x - a.x) / (b.t - a.t), y: (b.y - a.y) / (b.t - a.t) };
  }
}
