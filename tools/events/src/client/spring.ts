// Movement that can be caught: a spring goes on from where a thing is and how fast it was going, so a
// sheet let go of keeps the finger's speed and one grabbed halfway stops under it.

export interface Spring {
  /** Stops it where it is: the place and the speed (a second) it had. */
  stop(): { x: number; v: number };
  readonly on: boolean;
}

export const still = () => matchMedia("(prefers-reduced-motion: reduce)").matches;

/**
 * From `from` to `to`, starting at `v` a second. `response`: about how long it takes, in seconds;
 * `damping` 1 settles without passing the end, 0.8 passes it a little (only after a throw).
 */
export function spring(o: { from: number; to: number; v?: number; response?: number; damping?: number; near?: number; step: (x: number, v: number) => void; done?: () => void }): Spring {
  const { from, to, step, done } = o;
  const near = o.near ?? 0.4;
  let x = from;
  let v = o.v ?? 0;
  let on = true;
  if (still()) {
    on = false;
    step(to, 0);
    done?.();
    return { stop: () => ({ x: to, v: 0 }), on: false };
  }
  const w = (2 * Math.PI) / (o.response ?? 0.36);
  const z = o.damping ?? 1;
  const a = from - to;
  const b0 = v;
  const wd = w * Math.sqrt(Math.max(0, 1 - z * z));
  let t0 = 0;
  const tick = (now: number) => {
    if (!on) return;
    if (!t0) t0 = now - 1000 / 120;
    const t = (now - t0) / 1000;
    const e = Math.exp(-z * w * t);
    if (z < 1) {
      const b = (b0 + z * w * a) / wd;
      const c = Math.cos(wd * t);
      const s = Math.sin(wd * t);
      x = to + e * (a * c + b * s);
      v = e * ((b * wd - z * w * a) * c - (a * wd + z * w * b) * s);
    } else {
      const b = b0 + w * a;
      x = to + e * (a + b * t);
      v = e * (b - w * (a + b * t));
    }
    if (Math.abs(x - to) < near && Math.abs(v) < near * 12) {
      on = false;
      step(to, 0);
      done?.();
      return;
    }
    step(x, v);
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  return {
    stop() {
      on = false;
      return { x, v };
    },
    get on() {
      return on;
    },
  };
}

/** How far something let go of at `v` a second still goes, as a scroll slows down. */
export const thrown = (v: number, rate = 0.99) => ((v / 1000) * rate) / (1 - rate);

/** Past an edge a thing follows less and less. */
export const rubber = (over: number, size: number) => (over * size * 0.55) / (size + 0.55 * Math.abs(over));

/** The last few places of a finger, for the speed it left at. */
export class Trail {
  private at: { t: number; x: number }[] = [];
  add(x: number, t = performance.now()) {
    this.at.push({ t, x });
    while (this.at.length > 2 && t - this.at[0].t > 90) this.at.shift();
  }
  clear() {
    this.at = [];
  }
  /** Pixels a second; 0 when it had stopped before it was lifted. */
  speed(now = performance.now()): number {
    const a = this.at[0];
    const b = this.at[this.at.length - 1];
    if (!a || !b || b.t - a.t < 8 || now - b.t > 70) return 0;
    return ((b.x - a.x) / (b.t - a.t)) * 1000;
  }
}

/** A small tap felt in the hand: Android's motor; an iPhone's own for a switch (iOS 18). */
let label: HTMLLabelElement | null = null;
export function tick(ms = 8) {
  // (nothing's been touched yet: the browser would only complain)
  if (navigator.userActivation?.hasBeenActive === false) return;
  try {
    if (navigator.vibrate) return void navigator.vibrate(ms);
    if (!/iPhone/.test(navigator.userAgent)) return;
    if (!label) {
      label = document.createElement("label");
      label.setAttribute("aria-hidden", "true");
      label.style.display = "none";
      label.innerHTML = '<input type="checkbox" switch>';
      document.body.append(label);
    }
    label.click();
  } catch {
    // no motor, no matter
  }
}
