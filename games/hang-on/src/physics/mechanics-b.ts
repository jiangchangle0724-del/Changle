/** C30 clocks shared by host, replay and remote rendering. Times are simulation seconds. */
import type { Level, MoverDef, Pt, Rect, SpinnerDef } from './level';

export const MECHANICS_B = { fogIn: 0.4, fogOut: 0.6, fogWarn: 1, shakeWarn: 0.5, flourRadius: 120, flourBack: 3, flourW: 24, flourH: 28, flourMass: 0.25 } as const;
const mod = (n: number, d: number): number => ((n % d) + d) % d;

/** Fog starts at each period boundary (including t=0); `for` includes both fades. */
export function fogState(f: NonNullable<Level['fog']>, time: number): { alpha: number; warn: boolean } {
  const every = Math.max(1.01, f.every);
  const duration = Math.max(1, Math.min(every - 0.01, f.for));
  const u = mod(time + (f.phase ?? 0), every);
  const alpha = u < duration ? Math.max(0, Math.min(1, u / MECHANICS_B.fogIn, (duration - u) / MECHANICS_B.fogOut)) : 0;
  return { alpha, warn: u >= Math.max(duration, every - MECHANICS_B.fogWarn) };
}

/** First release at every-phase; warning is the half second immediately before it. */
export function shakeState(s: NonNullable<MoverDef['shake']>, time: number): { warn: boolean; cycle: number } {
  const every = Math.max(MECHANICS_B.shakeWarn, s.every);
  const clock = time + mod(s.phase ?? 0, every);
  return { cycle: Math.floor((clock + 1e-9) / every), warn: mod(clock, every) >= every - MECHANICS_B.shakeWarn - 1e-9 };
}

/** Count unique angular thresholds crossed by any arm in (from,to], in either direction. */
export function bellCrossings(s: SpinnerDef, degrees: number, from: number, to: number): number {
  if (!(degrees > 0) || !s.spin || to <= from) return 0;
  const step = degrees * Math.PI / 180;
  const thresholds = new Set<number>();
  for (let arm = 0; arm < s.arms; arm++) {
    const phase = (s.phase ?? 0) + arm * 2 * Math.PI / s.arms;
    const a = (phase + s.spin * from) / step;
    const b = (phase + s.spin * to) / step;
    const lo = s.spin > 0 ? Math.floor(a + 1e-9) + 1 : Math.ceil(b - 1e-9);
    const hi = s.spin > 0 ? Math.floor(b + 1e-9) : Math.ceil(a - 1e-9) - 1;
    for (let k = lo; k <= hi; k++) {
      const at = (k * step - phase) / s.spin;
      thresholds.add(Math.round(at * 1e9));
    }
  }
  return thresholds.size;
}

/** Translating oriented box against an axis-aligned grill, using the four SAT axes. */
export function sweptPropRect(a: Pt, b: Pt, w: number, h: number, angle: number, box: Rect): boolean {
  const c = Math.cos(angle), s = Math.sin(angle);
  const ux = { x: c, y: s }, uy = { x: -s, y: c };
  const center = { x: box.x + box.w / 2, y: box.y + box.h / 2 };
  let low = 0, high = 1;
  for (const axis of [{ x: 1, y: 0 }, { x: 0, y: 1 }, ux, uy]) {
    const radius = w / 2 * Math.abs(axis.x * ux.x + axis.y * ux.y) + h / 2 * Math.abs(axis.x * uy.x + axis.y * uy.y)
      + box.w / 2 * Math.abs(axis.x) + box.h / 2 * Math.abs(axis.y);
    const start = (a.x - center.x) * axis.x + (a.y - center.y) * axis.y;
    const velocity = (b.x - a.x) * axis.x + (b.y - a.y) * axis.y;
    if (Math.abs(velocity) < 1e-9) { if (Math.abs(start) > radius) return false; }
    else {
      const t1 = (-radius - start) / velocity, t2 = (radius - start) / velocity;
      low = Math.max(low, Math.min(t1, t2)); high = Math.min(high, Math.max(t1, t2));
      if (low > high) return false;
    }
  }
  return true;
}
